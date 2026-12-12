// 追加(1.19.0 / 複数の範囲 multiRangeSelection): すべての範囲へ 1 つの文字を書く処理です(React 非依存。機能の部品)。
//   1 つのセルのコピーを複数の範囲へ貼るとき(pasteFillsSelection が true)に使います。書く規則は貼り付けと同じ(列のパーサで
//   読む・書けないセルと検査で拒んだセルは書かずに知らせる・合成列と集計のセル・データでない行は飛ばす)。重なったセルは 1 回。
//   clientSide は 1 回の onRowsChange(元に戻すも 1 回)、serverSide は 1 回の書き戻し(読み込んでいない行は飛ばす = Delete と同じ)。
import type { GridColumn, GridSelection, RowModel } from '../model/gridTypes.unbound';
import type { ServerSideCellEditInput } from './serverSideEdits';
import type { PasteSkip } from '../utils/clipboard';
import { createCellWriteDraft, writeCellValue, type CellWriteDraft } from '../utils/permissions';
import { resolveCellParser } from './editorValues';
import { decideCellWrite, type ValidationLocaleText } from './validation';
import { isSyntheticColumnKey } from './detailRow';
import { getSelectableRowCount } from './newRow';
import { splitRangesIntoBands, toRangeRects } from './multiRangeSelection';

export type RangeFillParams<T> = {
  ranges: readonly NonNullable<GridSelection>[];
  text: string;
  rows: T[];
  rowModel: RowModel<T>;
  // 範囲の列の index と同じ並びの列(合成列を含む)。
  columns: readonly GridColumn<T>[];
  canWriteCell: (viewIndex: number, colIndex: number, row: T, column: GridColumn<T>) => boolean;
  // 結合に隠れたセル(書かない。縦の結合は始まりの行へ書いた値が写る)。
  isCoveredCell?: ((viewIndex: number, colIndex: number) => boolean) | undefined;
  validationTexts?: ValidationLocaleText | undefined;
  onSkip?: ((skip: PasteSkip<T>) => void) | undefined;
  onRowsChange?: ((rows: T[]) => void) | undefined;
  applyServerSideCellEdits?: ((edits: ServerSideCellEditInput<T>[]) => number) | undefined;
};

// 書いたら true(書けるセルが無ければ何もしない = 履歴にも積まない)。
export const fillRangesWithText = <T,>(params: RangeFillParams<T>): boolean => {
  const { rowModel, columns, text, canWriteCell, onSkip } = params;
  const bands = splitRangesIntoBands(toRangeRects(params.ranges, getSelectableRowCount(rowModel), columns.length));
  const separator = params.validationTexts?.multiSelectSeparator;
  const edits: ServerSideCellEditInput<T>[] = [];
  for (const band of bands) {
    for (let viewIndex = band.r0; viewIndex <= band.r1; viewIndex += 1) {
      const row = rowModel.getRow(viewIndex) as T | undefined;
      if (row == null || rowModel.getLabelRow?.(viewIndex) !== undefined || rowModel.getGroupRow?.(viewIndex) !== undefined) {
        continue;
      }
      const aggregates = rowModel.getTreeRow?.(viewIndex)?.aggregates;
      for (const [start, end] of band.cols) {
        for (let colIndex = start; colIndex <= end; colIndex += 1) {
          const column = columns[colIndex];
          if (
            column === undefined ||
            isSyntheticColumnKey(column.key) ||
            (aggregates !== undefined && column.key in aggregates) ||
            params.isCoveredCell?.(viewIndex, colIndex) === true
          ) {
            continue;
          }
          const skipBase = { rowIndex: viewIndex, sourceRowIndex: rowModel.getSourceIndex(viewIndex), colIndex, row, column, text };
          if (!canWriteCell(viewIndex, colIndex, row, column)) {
            onSkip?.({ ...skipBase, reason: 'readOnly' });
            continue;
          }
          const value = resolveCellParser(column, separator)(text, row);
          const decision = decideCellWrite(column, row, value, params.validationTexts);
          if (decision.action === 'reject') {
            onSkip?.({ ...skipBase, reason: 'invalid', value, message: decision.message });
            continue;
          }
          edits.push({ viewIndex, column, value });
        }
      }
    }
  }
  if (edits.length === 0) {
    return false;
  }
  if (params.applyServerSideCellEdits) {
    params.applyServerSideCellEdits(edits);
    return true;
  }
  if (!params.onRowsChange) {
    return false;
  }
  const nextRows = [...params.rows];
  // 行を写すのは 1 回だけ(貼り付け・フィルハンドルと同じ)。
  const drafts = new Map<number, CellWriteDraft<T>>();
  for (const { viewIndex, column, value } of edits) {
    const sourceIndex = rowModel.getSourceIndex(viewIndex);
    const base = sourceIndex === undefined ? undefined : nextRows[sourceIndex];
    if (sourceIndex === undefined || base === undefined) {
      continue;
    }
    let draft = drafts.get(sourceIndex);
    if (draft === undefined) {
      draft = createCellWriteDraft(base);
      drafts.set(sourceIndex, draft);
    }
    writeCellValue(draft, column, value);
  }
  if (drafts.size === 0) {
    return false;
  }
  for (const [sourceIndex, draft] of drafts) {
    nextRows[sourceIndex] = draft.row;
  }
  params.onRowsChange(nextRows);
  return true;
};
