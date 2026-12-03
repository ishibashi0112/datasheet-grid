// 追加(clear): Delete / Backspace による選択セルの値クリアの純粋ロジックです。
//   対象は selection(cell / row / col)、無ければ activeCell の単一セル。書き込みは
//   paste(applyClipboardMatrixToRows)と同じ view→source 解決 + canWriteCell ガードで、
//   クリア値は「空文字のペースト」と同じ規則(parseClipboardValue('') 経由、未定義なら '')です。
//   変更が 1 セルも無ければ rows の参照をそのまま返します(呼び出し側は changed=false で
//   emit をスキップでき、undo 履歴に no-op を積みません)。
import type { CellCoord, GridColumn, GridSelection } from '../model/gridTypes.unbound';
import type { ServerSideCellEditInput } from './serverSideEdits';
import {
  normalizeCellRange,
  normalizeColumnRange,
  normalizeRowRange,
} from '../model/gridSelectors';
import { clamp } from './geometry';
import { createCellWriteDraft, getCellValue, writeCellValue } from '../utils/permissions';
import { resolveCellParser } from './editorValues';
import { decideCellWrite } from './validation';

// クリア対象のビュー座標レンジです(両端 inclusive)。対象なしは null。
type ClearTarget = {
  startRow: number;
  endRow: number;
  startCol: number;
  endCol: number;
};

// selection / activeCell からクリア対象レンジを解決します。範囲は現在のビュー
//   (viewRowCount × columnCount)へクランプします(フィルター/ソートで selection が
//   縮小後のビューを超えているケースの防御)。
export const resolveClearTarget = (
  selection: GridSelection,
  activeCell: CellCoord | null,
  viewRowCount: number,
  columnCount: number,
): ClearTarget | null => {
  if (viewRowCount === 0 || columnCount === 0) {
    return null;
  }
  const maxRow = viewRowCount - 1;
  const maxCol = columnCount - 1;

  if (selection?.type === 'cell') {
    const range = normalizeCellRange(selection.range);
    return {
      startRow: clamp(range.start.row, 0, maxRow),
      endRow: clamp(range.end.row, 0, maxRow),
      startCol: clamp(range.start.col, 0, maxCol),
      endCol: clamp(range.end.col, 0, maxCol),
    };
  }
  if (selection?.type === 'row') {
    const range = normalizeRowRange(selection.startRow, selection.endRow);
    return {
      startRow: clamp(range.startRow, 0, maxRow),
      endRow: clamp(range.endRow, 0, maxRow),
      startCol: 0,
      endCol: maxCol,
    };
  }
  if (selection?.type === 'col') {
    const range = normalizeColumnRange(selection.startCol, selection.endCol);
    return {
      startRow: 0,
      endRow: maxRow,
      startCol: clamp(range.startCol, 0, maxCol),
      endCol: clamp(range.endCol, 0, maxCol),
    };
  }
  if (activeCell) {
    // クランプではなく範囲外は no-op に倒します(縮小後ビューの残留 activeCell で
    //   意図しないセルをクリアしないため)。
    if (activeCell.row > maxRow || activeCell.col > maxCol) {
      return null;
    }
    return {
      startRow: activeCell.row,
      endRow: activeCell.row,
      startCol: activeCell.col,
      endCol: activeCell.col,
    };
  }
  return null;
};

type ClearCellsArgs<T extends object> = {
  rows: T[];
  // view→source の解決です(paste と同じ contract: OOB は undefined → skip)。
  resolveSourceIndex: (viewIndex: number) => number | undefined;
  columns: GridColumn<T>[];
  selection: GridSelection;
  activeCell: CellCoord | null;
  viewRowCount: number;
  // 変更(audit RD-4): 第 5 引数にビュー行 index を足しました(canEditCell へはこちらを渡す)。
  canWriteCell: (
    originalRowIndex: number,
    colIndex: number,
    row: T,
    column: GridColumn<T>,
    viewIndex: number,
  ) => boolean;
  // 追加(1.10.0 / 切り取り): 消さないセル(切り取りの貼り付けで、貼り付け先と重なる元のセル)。
  skipCell?: ((viewIndex: number, colIndex: number) => boolean) | undefined;
};

// 空のセルの値(null / undefined / 空文字)。空のセルを空のクリア値で上書きしない判定に使います。
// 変更(1.11.0 の実アプリの点検 ED3-03): 空の配列(何も選んでいない複数選択)も空です(空のセルの Delete で毎回書いていた)。
const isEmptyCellValue = (value: unknown): boolean =>
  value == null || value === '' || (Array.isArray(value) && value.length === 0);

export const clearCellsInSelection = <T extends object>({
  rows,
  resolveSourceIndex,
  columns,
  selection,
  activeCell,
  viewRowCount,
  canWriteCell,
  skipCell,
}: ClearCellsArgs<T>): { nextRows: T[]; changed: boolean } => {
  const target = resolveClearTarget(
    selection,
    activeCell,
    viewRowCount,
    columns.length,
  );
  if (!target) {
    return { nextRows: rows, changed: false };
  }

  const nextRows = [...rows];
  let changed = false;

  for (
    let viewIndex = target.startRow;
    viewIndex <= target.endRow;
    viewIndex += 1
  ) {
    const originalRowIndex = resolveSourceIndex(viewIndex);
    if (originalRowIndex === undefined) {
      continue;
    }
    const currentRow = nextRows[originalRowIndex];
    if (!currentRow) {
      continue;
    }

    // 変更(1.8.0 の実アプリでの点検 C6-07): 行を写すのは 1 回だけ(列ごとに写すと幅の広い行で遅い)。
    const nextRow = createCellWriteDraft(currentRow);
    let rowChanged = false;

    for (
      let colIndex = target.startCol;
      colIndex <= target.endCol;
      colIndex += 1
    ) {
      const column = columns[colIndex];
      if (!column || skipCell?.(viewIndex, colIndex) === true) {
        continue;
      }
      if (!canWriteCell(originalRowIndex, colIndex, currentRow, column, viewIndex)) {
        continue;
      }
      // 変更(editor 基盤): パーサ解決を logic/editorValues.ts の共通規則へ集約しました。
      const clearedValue = resolveCellParser(column)('', currentRow);
      // 既にクリア値と同値なら書き込まず、no-op エントリを避けます。
      // 修正(audit L-18): 未設定(undefined)のセルをクリア値 null で上書きするのも変更なしとみなします
      //   (number / date 列の Delete で、空のセルに null が書かれ「変更あり」になっていた)。
      // 修正(1.8.0 の実アプリでの点検 C5-05): 空(null / undefined / '')のセルを空のクリア値で上書きするのも変更なし
      //   (select 列の Delete で、null のセルに '' が書かれ、変更の追跡で未保存になっていた)。
      const currentValue = getCellValue(nextRow.row, column);
      if (Object.is(currentValue, clearedValue) || (isEmptyCellValue(currentValue) && isEmptyCellValue(clearedValue))) {
        continue;
      }
      // 追加(validation): reject 列はクリア値が検証 NG ならスキップします
      //   (「必須列は Delete で空にできない」を表現)。mark 列(既定)は従来どおりクリア。
      if (decideCellWrite(column, currentRow, clearedValue).action === 'reject') {
        continue;
      }
      writeCellValue(nextRow, column, clearedValue);
      rowChanged = true;
    }

    if (rowChanged) {
      nextRows[originalRowIndex] = nextRow.row;
      changed = true;
    }
  }

  return changed ? { nextRows, changed } : { nextRows: rows, changed: false };
};

// 追加(SSRM 書き戻し): serverSide 用に「クリアすべきセル編集の集合」を作ります
//   (clearCellsInSelection のビュー走査版。rows 再構築の代わりに ServerSideCellEditInput を
//   返し、書き込みはフックの applyCellEdits が担います)。対象レンジ解決・ガード・クリア値・
//   同値/reject スキップの規則は clientSide 版と同一で、未ロード行(getRow undefined =
//   スケルトン)だけを追加でスキップします。
export const buildClearCellEdits = <T extends object>({
  getRow,
  columns,
  selection,
  activeCell,
  viewRowCount,
  canWriteCell,
  skipCell,
}: {
  getRow: (viewIndex: number) => T | undefined;
  columns: GridColumn<T>[];
  selection: GridSelection;
  activeCell: CellCoord | null;
  viewRowCount: number;
  // SSRM に source 空間は無いため、第 1 引数は view index です(getSourceIndex 恒等と同義)。
  canWriteCell: (
    viewIndex: number,
    colIndex: number,
    row: T,
    column: GridColumn<T>,
  ) => boolean;
  // 追加(1.10.0 / 切り取り): 消さないセル(clientSide 版と同じ)。
  skipCell?: ((viewIndex: number, colIndex: number) => boolean) | undefined;
}): ServerSideCellEditInput<T>[] => {
  const target = resolveClearTarget(
    selection,
    activeCell,
    viewRowCount,
    columns.length,
  );
  if (!target) {
    return [];
  }

  const edits: ServerSideCellEditInput<T>[] = [];
  for (
    let viewIndex = target.startRow;
    viewIndex <= target.endRow;
    viewIndex += 1
  ) {
    const row = getRow(viewIndex);
    if (!row) {
      continue;
    }
    for (
      let colIndex = target.startCol;
      colIndex <= target.endCol;
      colIndex += 1
    ) {
      const column = columns[colIndex];
      if (!column || skipCell?.(viewIndex, colIndex) === true) {
        continue;
      }
      if (!canWriteCell(viewIndex, colIndex, row, column)) {
        continue;
      }
      const clearedValue = resolveCellParser(column)('', row);
      // 修正(audit L-18): clientSide と同じく、未設定(undefined)のセルをクリア値 null で上書きするのも変更なしとみなします
      //   (書き戻し dataSource.updateRows と保存状態の表示が空振りで走っていた)。
      const currentValue = getCellValue(row, column);
      if (Object.is(currentValue, clearedValue) || (isEmptyCellValue(currentValue) && isEmptyCellValue(clearedValue))) {
        continue;
      }
      if (decideCellWrite(column, row, clearedValue).action === 'reject') {
        continue;
      }
      edits.push({ viewIndex, column, value: clearedValue });
    }
  }
  return edits;
};