// 追加(非依存化 ③-8): コピー / ペーストのコントローラです(React 非依存。旧 hooks/useGridClipboardController の
//   本体を移設)。
//   - computeIsWholeGridSelected は純関数で、レンダー中に読む値(ヘッダーの全選択表示等)のため
//     アダプタが毎レンダー計算します(コントローラの update を待たない)。
//   - handleCopy / handlePaste はイベント時に最新 args を読みます(hooks/useController の update 前提)。
//     ペーストのイベントは構造的型 ClipboardEventLike で受け、React 合成イベント / ネイティブの両方に
//     対応します。
//   - 書き込み経路は clientSide(rows / columns の拡張を含む)と serverSide(applyServerSideCellEdits)。
import { gridActions, type GridUiAction } from '../model/gridActions';
import type {
  CellCoord,
  GridColumn,
  GridPasteSkippedCell,
  GridRowKey,
  GridSelection,
  GridUiState,
  RowModel,
  SpreadsheetGridProps,
} from '../model/gridTypes.unbound';
import { getSelectionRanges, normalizeCellRange, normalizeColumnRange, normalizeRowRange } from '../model/gridSelectors';
import type { GridCopiedRange, GridCutSource } from '../model/gridStore';
import { formatCellClipboardText } from '../logic/selectLabels';
import { isMultiSelectCell, isSameMultiSelectValue } from '../logic/multiSelect';
import { clamp } from '../logic/geometry';
import { shouldIgnoreGridKeydown } from '../logic/domGuards';
import { getActiveElement } from '../utils/shadowDom';
import { getCellValue, isCellEditable, isViewCellEditable } from '../utils/permissions';
import { resolveCellParser } from '../logic/editorValues';
import {
  applyClipboardMatrixToRows,
  buildClipboardCellEdits,
  filterClipboardColumns,
  formatClipboardCell,
  joinTsvLines,
  joinTsvRow,
  parseClipboardText,
  type PasteSkip,
  resolvePasteColumnIndexes,
  serializeSelectionToTsv,
  writeTextToClipboard,
  buildClipboardHeaderText,
  resolveClipboardHeaderLayout,
  RICH_COPY_MAX_CELLS,
} from '../utils/clipboard';
import type { ColumnGroupTree } from '../logic/columnGroupCells';
import type { ConditionalFormatStatsMap } from '../logic/conditionalFormat';
import type { ClipboardHtmlRow, ClipboardHtmlSpan, RichCopyParts } from '../logic/clipboardHtml';
import type { CellSpanIndex, CellSpanRect } from '../logic/cellSpans';
import type { ServerSideCellEditInput } from '../logic/serverSideEdits';
import type { ValidationLocaleText } from '../logic/validation';
import { findFirstPasteRow, resolvePasteTargetViewIndexes } from '../logic/labelRows';
import { getSelectableRowCount } from '../logic/newRow';
import { expandPasteMatrixToSelection } from '../logic/pasteFill';
import { buildClearCellEdits, clearCellsInSelection, resolveClearTarget } from '../logic/clearCells';
import { isSyntheticColumnKey } from '../logic/detailRow';
import type { RangeJoinPlan, RangeRun } from '../logic/multiRangeSelection';
import type { RangeFillParams } from '../logic/multiRangeWrites';
import { isEditingAtEvent, readLiveUiState } from './liveUiState';

export type ClipboardEventLike = {
  clipboardData: { getData: (type: string) => string } | null;
  preventDefault: () => void;
  // 追加(audit RD-2): 発火元。エディタ input / renderCell 内の入力要素からの paste はグリッドが扱わない。
  target?: EventTarget | null;
};

export type ClipboardControllerArgs<T extends object> = {
  rows: T[];
  rowModel: RowModel<T>;
  // 追加(audit L-01): consumer が渡した列定義そのもの(論理順・非表示列込み・合成列なし)。列あふれ
  //   貼り付けの onColumnsChange はこれに overflow 列を足して返す(visibleColumns は視覚順 + 合成列の
  //   書き込み用で、そのまま返すと非表示列が消え合成列が混入する)。未指定なら従来どおり visibleColumns 基準。
  columns?: readonly GridColumn<T>[];
  visibleColumns: GridColumn<T>[];
  uiState: GridUiState;
  // 追加(Solid 版 段階 0-1): イベントの時点の状態(store の getState。controllers/liveUiState)。省略は uiState。
  getUiState?: (() => GridUiState) | undefined;
  readOnly: boolean;
  canEditCell: SpreadsheetGridProps<T>['canEditCell'];
  // 追加(audit RD-4): 貼り付けで末尾へ追加した行の rowKey(canEditCell の context)を求めるための行キー解決。
  //   未指定なら元 rows の index(rowKeyGetter 未指定時の既定と同じ)。
  rowKeyGetter?: (row: T, sourceIndex: number) => GridRowKey;
  createRow?: () => T;
  createOverflowColumn?: (columnIndex: number) => GridColumn<T>;
  onRowsChange?: (nextRows: T[]) => void;
  onColumnsChange?: (nextColumns: GridColumn<T>[]) => void;
  applyServerSideCellEdits?: (edits: ServerSideCellEditInput<T>[]) => number;
  isRowExportable?: SpreadsheetGridProps<T>['isRowExportable'];
  dispatch: (action: GridUiAction) => void;
  // 追加(1.1.0 / 2026-11-09 実アプリの総点検 AP-09): 貼り付けで書かなかったセルの通知(1 回の貼り付けで 1 回。無ければ
  //   呼ばない)と、そのメッセージの文言(localeText。省略は日本語の既定)。
  onPasteSkipped?: SpreadsheetGridProps<T>['onPasteSkipped'];
  localeTexts?: ValidationLocaleText;
  // 追加(1.2.0 / 2026-11-09 実アプリの総点検 A-08): 範囲を選んで貼ったとき、コピーが範囲を割り切れれば範囲いっぱいに
  //   繰り返すか(既定 true = Excel と同じ。false で 1.1 までと同じく範囲の左上から 1 回だけ)。
  pasteFillsSelection?: boolean;
  // 追加(motion-4 / M-3): コピーが成功したとき(クリップボードへ書けたとき)に、コピー元の選択を通知します。
  //   シェルはこれで view スライスの copiedRange(動く点線)を立てます。
  //   変更(1.10.0 / Excel のキー): 切り取りのときは元のセルの控え(cut)を添えます(copiedRange.cut へ入れる)。
  // 変更(1.19.0 / 複数の範囲): 複数の範囲をつないでコピーしたときは、すべての範囲(ranges。最後が selection)も添えます。
  onCopied?: (
    selection: NonNullable<GridSelection>,
    cut?: GridCutSource,
    ranges?: readonly NonNullable<GridSelection>[],
  ) => void;
  // 追加(1.10.0 / Excel のキー): 今のコピー範囲(view スライスの copiedRange)。切り取りが生きている(今の見え方のまま =
  //   model/gridStore の isCopiedRangeCurrent)ときだけ返します。省略 = 切り取りの後の貼り付けもふつうの貼り付け。
  getLiveCopiedRange?: (() => GridCopiedRange | null) | undefined;
  // 追加(1.10.0 / Excel のキー): 切り取りを貼り終えたとき(シェルが copiedRange を消す = 点線が消える)。
  onCutPasted?: (() => void) | undefined;
  // 追加(1.12.0 / copyHeaders): コピーの先頭に列の名前の行(列のグループの段も)を入れるか。切り取りには入れません(貼ると
  //   見出しが値になるため)。このグリッドへすぐ貼り直したとき(コピーした時点の見え方のまま)は見出しの行を飛ばします。
  copyHeaders?: boolean | undefined;
  // 追加(1.12.0 / copyHeaders): 列のグループの木(グループの段の見出し。無ければ段なし)。
  columnGroupTree?: ColumnGroupTree | null | undefined;
  // 追加(1.12.0 / 書式つきコピー): copyFormat="rich" で機能 richCopy があるときだけ、その部品(無ければ文字だけ)。
  richCopy?: RichCopyParts | undefined;
  // 追加(1.12.0 / 書式つきコピー): 色を読む要素(表の中。トークンを継ぐ所)。
  getCopyColorHost?: (() => Element | null) | undefined;
  // 追加(1.12.0 / 書式つきコピー): 条件付き書式の機能があるときだけ、列ごとの min / max(カラースケールの色)。
  getConditionalFormatStats?: (() => ConditionalFormatStatsMap) | undefined;
  // 追加(1.16.0 / セルの結合): 機能 cellSpan があるときだけ、描いた結合の表(書式つきのコピーの rowspan / colspan)。
  //   文字のコピー(TSV)は結合に関係なく行ごとの値です。
  // 変更(1.16.0 の実アプリの点検 CS3-01): 貼り付けの書き込みの範囲(scopeWrites)も。
  cellSpans?: { current: () => CellSpanIndex; scopeWrites?: (<R,>(area: CellSpanRect | null, run: () => R) => R) | undefined } | undefined;
  // 追加(1.19.0 / 複数の範囲): 機能 multiRangeSelection があるときだけ、その部品(つなぎ方・1 つの値をすべての範囲へ書く)。
  //   無ければ足した範囲があっても最後の範囲だけ(足した範囲は機能の無い表では作られない)。
  multiRange?: MultiRangeClipboardParts | undefined;
  // 追加(1.19.0 / 複数の範囲): 複数の範囲でコピー / 切り取り / 貼り付けができなかったとき(シェルがセルの下に案内を出す。
  //   クリップボードと点線は変えない)。
  onMultiRangeUnavailable?: ((kind: 'copy' | 'cut' | 'paste') => void) | undefined;
};

// 追加(1.19.0 / 複数の範囲): クリップボードが使う機能の部品(engine/multiRangeSelection の multiRangeSelectionCore)。
export type MultiRangeClipboardParts = {
  planRangeJoin: (ranges: readonly NonNullable<GridSelection>[], rowCount: number, colCount: number) => RangeJoinPlan | null;
  fillRangesWithText: <T>(params: RangeFillParams<T>) => boolean;
};

// 追加(1.16.0 の実アプリの点検 CS3-01): 範囲の選択が 1 つの結合(2 セル以上)そのものか。1 つの結合のコピーは 1 つのセルの
//   コピーと同じに扱います(見出しを付けない・このグリッドへ貼るときは 1 つの値)。
const isSingleSpanSelection = (index: CellSpanIndex | undefined, selection: GridSelection): boolean => {
  if (!index?.active || selection === null || selection.type !== 'cell') {
    return false;
  }
  const { start, end } = selection.range;
  const top = Math.min(start.row, end.row);
  const left = Math.min(start.col, end.col);
  const span = index.getSpan(top, left);
  return (
    span !== null &&
    span.top === top &&
    span.left === left &&
    span.bottom === Math.max(start.row, end.row) &&
    span.right === Math.max(start.col, end.col)
  );
};

// 追加(1.18.0 / 右クリックの標準の項目): コピー・切り取り・貼り付けの範囲を今の選択の代わりに渡す形です(右クリックしたセルが
//   選んだ範囲の外のとき、そのセルだけに効かせる。選択そのものは変えない)。
export type ClipboardScope = {
  selection: GridSelection;
  activeCell: CellCoord;
  // 追加(1.19.0 / 複数の範囲): 足した範囲(右クリックしたのがどれかの範囲の中のとき。すべての範囲に効く)。
  extraSelections?: readonly NonNullable<GridSelection>[] | undefined;
};

// 変更(1.19.0 / 複数の範囲): 範囲を渡したら、その範囲(と渡した足した範囲)だけを見ます。
const withClipboardScope = (uiState: GridUiState, scope: ClipboardScope | undefined): GridUiState =>
  scope === undefined
    ? uiState
    : {
        ...uiState,
        selection: scope.selection,
        activeCell: scope.activeCell,
        extraSelections: scope.extraSelections !== undefined && scope.extraSelections.length > 0 ? scope.extraSelections : undefined,
      };

export type ClipboardController<T extends object> = {
  update: (args: ClipboardControllerArgs<T>) => void;
  // 変更(1.18.0): scope を渡すと今の選択の代わりにその範囲をコピーします(右クリックの標準の項目)。
  handleCopy: (scope?: ClipboardScope) => Promise<void>;
  // 追加(1.10.0 / Excel のキー): Ctrl / ⌘ + X。コピーと同じ文字をクリップボードへ入れ、元のセルを控えます(値はまだ変えない)。
  //   readOnly の表・書き込み口の無い表ではコピーと同じです。
  handleCut: (scope?: ClipboardScope) => Promise<void>;
  handlePaste: (event: ClipboardEventLike) => void;
  // 追加(1.18.0 / 右クリックの標準の項目): メニューから読んだ文字を Ctrl+V と同じ規則で貼ります(イベントの発火元は見ない)。
  //   貼ったら true(読み取り専用・書き込み口が無い・編集中・空の文字は false)。
  pasteText: (text: string, scope?: ClipboardScope) => boolean;
};

// 追加(1.10.0 / 切り取り): クリップボードの文字を比べるための形(Windows の CRLF と末尾の改行の違いを無視)。
// 型だけの宣言です(ブラウザに process は無く、利用側のバンドラが process.env.NODE_ENV を文字列へ置き換える)。
declare const process: { env: { NODE_ENV?: string } };

const normalizeClipboardTextForCompare = (text: string): string => text.replace(/\r\n?/g, '\n').replace(/\n+$/, '');
// 追加(1.12.0 の実アプリの点検 RC3-11): 文字の指紋(FNV-1a 32 bit)。copyHeaders の見出しを飛ばすかを、コピーした文字を
//   持ち続けずに見分けます(140 万セルの Ctrl+A のコピーで約 20MB を次のコピーまで持っていた)。
const textFingerprint = (text: string): number => {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
};

// 追加(1.11.0 の実アプリの点検 ED5-01): 貼り付けのイベントの発火元は、フォーカスではなく文書の選択(キャレット)の位置に
//   なります(Chromium)。表の右の余白を押すと最後の列の見出しのボタン(列メニュー)にキャレットが残り、セルを押しても
//   動かないため、その後の Ctrl+V がボタンからの貼り付けとして捨てられていました(1.10.0 から)。フォーカスのある要素が
//   あればそれで決め、無いとき(body)だけ発火元で決めます。
const resolvePasteGuardTarget = (target: EventTarget | null): EventTarget | null => {
  const active = getActiveElement(target instanceof Node ? target : null);
  return active instanceof HTMLElement && active !== active.ownerDocument.body ? active : target;
};

// セル範囲選択が「グリッド全体」を覆っているか(行 0..last × 列 0..last)。
export const computeIsWholeGridSelected = (
  selection: GridSelection,
  viewRowCount: number,
  columnCount: number,
): boolean => {
  if (viewRowCount === 0 || columnCount === 0 || selection?.type !== 'cell') {
    return false;
  }
  const { start, end } = selection.range;
  const startRow = Math.min(start.row, end.row);
  const startCol = Math.min(start.col, end.col);
  const endRow = Math.max(start.row, end.row);
  const endCol = Math.max(start.col, end.col);
  return (
    startRow === 0 &&
    startCol === 0 &&
    endRow === viewRowCount - 1 &&
    endCol === columnCount - 1
  );
};

// 追加(1.0.1 / 実アプリの総点検 AP-02): 貼り付けの起点です。範囲を選んでいるときは範囲の左上(Excel と同じ)。
//   従来はいつもアクティブセルから貼っていたため、Shift+↓ で選んだ範囲(アクティブセルが範囲の下端へ動く)では範囲の
//   下から、列見出しで選んだ列では前のアクティブ行から貼られ、範囲の外へ書き込んでいました。列の選択は先頭の行、行の
//   選択は先頭の列(合成列は resolvePasteColumnIndexes が飛ばす)から。アクティブセルが範囲の外にあるときは従来どおり。
export const resolvePasteAnchor = (selection: GridSelection, activeCell: CellCoord): CellCoord => {
  if (selection?.type === 'cell') {
    const range = normalizeCellRange(selection.range);
    const inside =
      activeCell.row >= range.start.row &&
      activeCell.row <= range.end.row &&
      activeCell.col >= range.start.col &&
      activeCell.col <= range.end.col;
    return inside ? range.start : activeCell;
  }
  if (selection?.type === 'col') {
    return { row: 0, col: Math.min(selection.startCol, selection.endCol) };
  }
  if (selection?.type === 'row') {
    return { row: Math.min(selection.startRow, selection.endRow), col: 0 };
  }
  return activeCell;
};

// 追加(1.16.0 の別視点のレビュー H1): 貼り付け先のうち結合に隠れたセル(ビュー行:列 → そのセルに残る文字)。結合が無ければ null。
//   縦の結合は、左上のセルへも貼るならその文字(結合のすべての行へ写る)、貼らないなら今の値の文字。横の結合の右の列は自分の
//   今の値の文字(隠れたまま残る)。
const resolveCoveredPasteTexts = <T extends object,>(
  current: ClipboardControllerArgs<T>,
  matrix: readonly (readonly string[])[],
  startRow: number,
  pasteColumnIndexes: readonly number[],
  targetViewIndex: (viewIndex: number) => number,
  viewRowCount: number,
): Map<string, string> | null => {
  const index = current.cellSpans?.current();
  if (!index?.active) {
    return null;
  }
  const { rowModel, visibleColumns } = current;
  const separator = current.localeTexts?.multiSelectSeparator;
  const offsetOfRow = new Map<number, number>();
  for (let offset = 0; offset < matrix.length; offset += 1) {
    offsetOfRow.set(targetViewIndex(startRow + offset), offset);
  }
  const textOf = (viewIndex: number, colIndex: number): string => {
    const row = rowModel.getRow(viewIndex);
    const column = visibleColumns[colIndex];
    return row == null || column === undefined ? '' : formatCellClipboardText(column, getCellValue(row, column), row, separator);
  };
  let out: Map<string, string> | null = null;
  for (let offset = 0; offset < matrix.length; offset += 1) {
    const viewIndex = targetViewIndex(startRow + offset);
    if (viewIndex >= viewRowCount) {
      continue;
    }
    const cells = matrix[offset];
    for (let colOffset = 0; colOffset < cells.length; colOffset += 1) {
      const colIndex = pasteColumnIndexes[colOffset];
      if (colIndex === undefined) {
        continue;
      }
      const span = index.getSpan(viewIndex, colIndex);
      if (span === null || (span.top === viewIndex && span.left === colIndex)) {
        continue;
      }
      let kept: string;
      if (span.left === span.right) {
        const anchorOffset = offsetOfRow.get(span.top);
        const anchorText = anchorOffset === undefined ? undefined : matrix[anchorOffset][colOffset];
        kept = anchorText ?? textOf(span.top, span.left);
      } else {
        kept = textOf(viewIndex, colIndex);
      }
      (out ??= new Map()).set(`${viewIndex}:${colIndex}`, kept);
    }
  }
  return out;
};

// 追加(1.1.0 / AP-09): 書かなかったセル 1 つぶんの知らせを、onPasteSkipped の形へ直します。
// 追加(1.2.0 の見直し QG-2): 選んだ範囲(セル範囲 / 行選択)に、まだ読み込んでいない行(serverSide のブロック)があるか。
const selectionHasUnloadedRows = <T,>(selection: GridSelection, rowModel: RowModel<T>): boolean => {
  let from: number;
  let to: number;
  if (selection?.type === 'cell') {
    from = Math.min(selection.range.start.row, selection.range.end.row);
    to = Math.max(selection.range.start.row, selection.range.end.row);
  } else if (selection?.type === 'row') {
    from = Math.min(selection.startRow, selection.endRow);
    to = Math.max(selection.startRow, selection.endRow);
  } else {
    return false;
  }
  to = Math.min(to, rowModel.getRowCount() - 1);
  for (let row = Math.max(from, 0); row <= to; row += 1) {
    if (rowModel.getRow(row) == null && rowModel.getLabelRow?.(row) === undefined) {
      return true;
    }
  }
  return false;
};

// 変更(1.15.0 / ページ送り): rowIndex はページの中の番号、pageStart を足して全ページの通し番号で知らせます。
const toSkippedCell = <T,>(
  skip: PasteSkip<T>,
  rowIndex: number,
  rowKey: GridRowKey,
  pageStart: number | undefined,
): GridPasteSkippedCell<T> => {
  const cell: GridPasteSkippedCell<T> = {
    row: skip.row,
    rowKey,
    rowIndex: rowIndex + (pageStart ?? 0),
    columnKey: skip.column.key,
    colIndex: skip.colIndex,
    text: skip.text,
    reason: skip.reason,
  };
  if (skip.reason === 'invalid') {
    cell.value = skip.value;
    cell.message = skip.message;
  }
  return cell;
};

export const createClipboardController = <T extends object>(): ClipboardController<T> => {
  let args: ClipboardControllerArgs<T> | null = null;

  const update = (next: ClipboardControllerArgs<T>) => {
    args = next;
  };

  // isRowExportable の行フィルタ(コピー / エクスポート対象行の判定)。
  const rowIncludedFilter = (
    current: ClipboardControllerArgs<T>,
  ): ((row: T, viewRowIndex: number) => boolean) | undefined => {
    const { isRowExportable, rowModel } = current;
    if (!isRowExportable) {
      return undefined;
    }
    return (row, viewRowIndex) =>
      isRowExportable(row, {
        viewRowIndex,
        rowKey: rowModel.getRowKey(viewRowIndex) ?? viewRowIndex,
      });
  };

  // 変更(1.19.0 / 複数の範囲): 列と行の区間を渡すと、その列と行だけ(複数の範囲のつないだコピー)。省略は表の全体。
  const serializeWholeGridToTsv = (
    current: ClipboardControllerArgs<T>,
    columns: readonly GridColumn<T>[] = current.visibleColumns,
    rowRuns?: readonly RangeRun[],
  ): string => {
    const { rowModel } = current;
    // 変更(FC-03): 合成列(行ドラッグハンドル / 展開トグル / 自動グループ列)は出しません。
    const copyColumns = filterClipboardColumns(columns as GridColumn<T>[]);
    const rowCount = rowModel.getRowCount();
    if (rowCount === 0 || copyColumns.length === 0) {
      return '';
    }
    const isRowIncluded = rowIncludedFilter(current);
    const separator = current.localeTexts?.multiSelectSeparator;
    const lines: string[] = [];
    for (const [runStart, runEnd] of rowRuns ?? [[0, rowCount - 1]]) {
      for (let viewIndex = runStart; viewIndex <= Math.min(runEnd, rowCount - 1); viewIndex += 1) {
        const row = rowModel.getRow(viewIndex);
        if (!row) {
          continue;
        }
        if (isRowIncluded && !isRowIncluded(row, viewIndex)) {
          continue;
        }
        // 変更(1.9.0 / ツリーデータ): 子を持つ行の集計のある列は集計値(画面と同じ)。
        const aggregates = rowModel.getTreeRow?.(viewIndex)?.aggregates;
        lines.push(
          joinTsvRow(
            copyColumns.map((column) =>
              aggregates !== undefined && column.key in aggregates
                ? formatCellClipboardText(column, aggregates[column.key], row, separator)
                : formatClipboardCell(row, column, separator),
            ),
          ),
        );
      }
    }
    // 変更(1.0.2 / レビュー QA-10): 範囲のコピーと同じく、最後の行がすべて空なら末尾に改行を足します(RV-C1。1 列の表で
    //   全体を選んでコピーすると、貼り付けで最後の空の行が消えていた)。
    return joinTsvLines(lines);
  };

  // 追加(1.12.0 / copyHeaders・書式つきコピー): コピーする列と行の範囲(文字のコピーと同じ決め方。行は両端を含むビューの行)。
  const resolveCopyRegion = (
    current: ClipboardControllerArgs<T>,
    selection: GridSelection,
  ): { columns: GridColumn<T>[]; startRow: number; endRow: number } | null => {
    if (!selection) {
      return null;
    }
    const { rowModel, visibleColumns } = current;
    const lastRow = rowModel.getRowCount() - 1;
    if (computeIsWholeGridSelected(selection, getSelectableRowCount(rowModel), visibleColumns.length)) {
      return { columns: filterClipboardColumns(visibleColumns), startRow: 0, endRow: lastRow };
    }
    if (selection.type === 'cell') {
      const range = normalizeCellRange(selection.range);
      return {
        columns: filterClipboardColumns(visibleColumns.slice(range.start.col, range.end.col + 1)),
        startRow: range.start.row,
        endRow: Math.min(range.end.row, lastRow),
      };
    }
    if (selection.type === 'row') {
      const range = normalizeRowRange(selection.startRow, selection.endRow);
      return { columns: filterClipboardColumns(visibleColumns), startRow: range.startRow, endRow: Math.min(range.endRow, lastRow) };
    }
    const range = normalizeColumnRange(selection.startCol, selection.endCol);
    return {
      columns: filterClipboardColumns(visibleColumns.slice(range.startCol, range.endCol + 1)),
      startRow: 0,
      endRow: lastRow,
    };
  };

  // 選択のコピーの文字(全体を選んでいれば表の全体)。
  //   変更(1.12.0 / copyHeaders): withHeaders で先頭に見出しの行を入れます(header にその文字を返す)。
  const serializeCopyText = (
    current: ClipboardControllerArgs<T>,
    selection: GridSelection,
    withHeaders = false,
  ): { text: string; header: string | null } => {
    const body = serializeCopyBody(current, selection);
    if (!withHeaders || body === '') {
      return { text: body, header: null };
    }
    const region = resolveCopyRegion(current, selection);
    if (region === null || region.columns.length === 0) {
      return { text: body, header: null };
    }
    const header = buildClipboardHeaderText(
      resolveClipboardHeaderLayout(current.columnGroupTree, region.columns),
      region.columns,
    );
    return { text: `${header}\n${body}`, header };
  };

  const serializeCopyBody = (current: ClipboardControllerArgs<T>, selection: GridSelection): string => {
    const { rowModel, visibleColumns } = current;
    // 変更(1.10.0 / 入力行): 入力行は範囲で選べないので、表の全体 = 入力行の手前まで。
    const wholeGrid = computeIsWholeGridSelected(
      selection,
      getSelectableRowCount(rowModel),
      visibleColumns.length,
    );
    return wholeGrid
      ? serializeWholeGridToTsv(current)
      : serializeSelectionToTsv(
          rowModel.getRow,
          rowModel.getRowCount(),
          visibleColumns,
          selection,
          rowIncludedFilter(current),
          rowModel.getTreeRow ? (viewIndex) => rowModel.getTreeRow?.(viewIndex)?.aggregates : undefined,
          current.localeTexts?.multiSelectSeparator,
        );
  };

  // 追加(1.10.0 / 切り取り): 元のセルの控え(範囲と行・列のキー)。readOnly の表・書き込み口の無い表では控えません(コピーと同じ)。
  const buildCutSource = (
    current: ClipboardControllerArgs<T>,
    selection: NonNullable<GridSelection>,
    text: string,
  ): GridCutSource | undefined => {
    const { rowModel, visibleColumns, readOnly, onRowsChange, applyServerSideCellEdits } = current;
    if (readOnly || (!onRowsChange && !applyServerSideCellEdits)) {
      return undefined;
    }
    const region = resolveClearTarget(selection, null, rowModel.getRowCount(), visibleColumns.length);
    if (region === null) {
      return undefined;
    }
    const rowKeys: (GridRowKey | undefined)[] = [];
    for (let viewIndex = region.startRow; viewIndex <= region.endRow; viewIndex += 1) {
      // 読み込んでいない行・ラベル行・グループ行はキーを読まない(rowKeyGetter が行を読むと例外になりうる)。
      rowKeys.push(rowModel.getRow(viewIndex) == null ? undefined : rowModel.getRowKey(viewIndex));
    }
    const columnKeys: string[] = [];
    for (let colIndex = region.startCol; colIndex <= region.endCol; colIndex += 1) {
      columnKeys.push(visibleColumns[colIndex]?.key ?? '');
    }
    return { text, ...region, rowKeys, columnKeys };
  };

  // 追加(1.12.0 / 書式つきコピー): 書式つきの表の HTML(機能 richCopy があり、セルが RICH_COPY_MAX_CELLS 以下のとき)。
  const buildRichHtml = (
    current: ClipboardControllerArgs<T>,
    richCopy: RichCopyParts,
    selection: GridSelection,
    withHeaders: boolean,
    // 追加(1.19.0 / 複数の範囲): つないだコピーの列と行の区間(渡したら selection の代わり。結合は書かない)。
    joined?: { columns: GridColumn<T>[]; rowRuns: readonly RangeRun[] },
  ): string | null => {
    const single = joined === undefined ? resolveCopyRegion(current, selection) : null;
    const region: { columns: GridColumn<T>[]; rowRuns: readonly RangeRun[] } | null =
      joined ?? (single === null ? null : { columns: single.columns, rowRuns: [[single.startRow, single.endRow]] });
    if (region === null || region.columns.length === 0) {
      return null;
    }
    const rowTotal = region.rowRuns.reduce((sum, [start, end]) => sum + Math.max(end - start + 1, 0), 0);
    if (rowTotal === 0 || rowTotal * region.columns.length > RICH_COPY_MAX_CELLS) {
      return null;
    }
    const { rowModel, visibleColumns } = current;
    const isRowIncluded = rowIncludedFilter(current);
    const rows: ClipboardHtmlRow<T>[] = [];
    for (const [runStart, runEnd] of region.rowRuns) {
      for (let viewIndex = runStart; viewIndex <= runEnd; viewIndex += 1) {
        const row = rowModel.getRow(viewIndex);
        if (!row || (isRowIncluded && !isRowIncluded(row, viewIndex))) {
          continue;
        }
        rows.push({ row, viewIndex, aggregates: rowModel.getTreeRow?.(viewIndex)?.aggregates });
      }
    }
    if (rows.length === 0) {
      return null;
    }
    const tree = current.columnGroupTree ?? null;
    const stats = current.getConditionalFormatStats?.();
    // 結合(コピーする表の中で切ったもの)。左上のセルは rowspan / colspan、隠れたセルは書かない。
    let spans: ((rowIndex: number, colIndex: number) => ClipboardHtmlSpan) | undefined;
    const spanIndex = joined === undefined ? current.cellSpans?.current() : undefined;
    if (spanIndex?.active) {
      const placements = spanIndex.spansIn(
        rows.map((entry) => entry.viewIndex),
        region.columns.map((column) => visibleColumns.indexOf(column)),
      );
      if (placements.length > 0) {
        const width = region.columns.length;
        const cells = new Map<number, ClipboardHtmlSpan>();
        for (const placement of placements) {
          for (let row = placement.row; row < placement.row + placement.rowSpan; row += 1) {
            for (let col = placement.col; col < placement.col + placement.colSpan; col += 1) {
              cells.set(row * width + col, 'covered');
            }
          }
          cells.set(placement.row * width + placement.col, { rowSpan: placement.rowSpan, colSpan: placement.colSpan });
        }
        spans = (rowIndex, colIndex) => cells.get(rowIndex * width + colIndex) ?? null;
      }
    }
    const colors = richCopy.createClipboardColorResolver(current.getCopyColorHost?.() ?? null);
    try {
      return richCopy.buildClipboardHtml<T>({
        columns: region.columns,
        rows,
        header: withHeaders ? resolveClipboardHeaderLayout(tree, region.columns) : null,
        groupAlign: (key) => tree?.groups.get(key)?.definition.headerAlign,
        conditionalFormat: stats
          ? {
              stats,
              chipContext: (entry, column, value) => ({
                row: entry.row,
                rowIndex: entry.viewIndex + (rowModel.pageStart ?? 0),
                sourceRowIndex: rowModel.getSourceIndex(entry.viewIndex) ?? entry.viewIndex,
                rowKey: rowModel.getRowKey(entry.viewIndex) ?? entry.viewIndex,
                colIndex: visibleColumns.indexOf(column),
                value,
                column,
                isActive: false,
                isSelected: true,
                isEditing: false,
                readOnly: current.readOnly,
              }),
            }
          : undefined,
        separator: current.localeTexts?.multiSelectSeparator,
        spans,
        colors,
      });
    } finally {
      colors.dispose();
    }
  };

  // 追加(1.12.0 / copyHeaders): 最後のコピーの見出し(このグリッドへすぐ貼り直したときに飛ばす)。
  let ownCopyHeader: { selection: NonNullable<GridSelection>; header: string; length: number; fingerprint: number } | null = null;
  // 追加(1.16.0 の実アプリの点検 CS3-01): 最後のコピーが 1 つの結合のセルそのものだったときの文字の指紋。その文字をこのグリッド
  //   へ貼るときは、結合の行ごとに繰り返した文字ではなく 1 つの値として貼ります(1 セルのコピーと同じく、選んだ範囲を埋める。
  //   小さい結合へ貼ったときに下の別の結合まで書き換えていた)。ほかのアプリへは行ごとの値のまま。
  let ownCopySpan: { length: number; fingerprint: number } | null = null;
  const collapseOwnSpanCopy = (text: string, matrix: string[][]): string[][] => {
    const own = ownCopySpan;
    if (own === null || matrix.length === 0) {
      return matrix;
    }
    const normalized = normalizeClipboardTextForCompare(text);
    if (normalized.length !== own.length || textFingerprint(normalized) !== own.fingerprint) {
      return matrix;
    }
    return [[matrix[0]?.[0] ?? '']];
  };

  const copySelection = async (cut: boolean, scope?: ClipboardScope) => {
    if (args === null) {
      return;
    }
    const current = args;
    // 変更(Solid 版 段階 0-1): 状態はイベントの時点の store から読みます(getUiState が無いときは update で受けた値)。
    // 変更(1.18.0): 右クリックの標準の項目は範囲(scope)を渡します。
    const uiState = withClipboardScope(readLiveUiState(current), scope);
    // 追加(1.19.0 / 複数の範囲): 範囲を足していれば、すべての範囲をつないでコピーします(切り取りはできない)。
    if (current.multiRange !== undefined && uiState.extraSelections !== undefined) {
      await copyRanges(current, current.multiRange, getSelectionRanges(uiState), cut);
      return;
    }
    // 変更(1.3.0 / Solid 版の品質の段 2 S9-02): 範囲の選択が無いとき(1 セルを選んで Escape を押した後など。見た目は
    //   1 セルを選んでいるときと同じ)は、アクティブセルの 1 セルをコピーします(これまでは何もコピーせず、Delete だけ効いた)。
    const selection: GridSelection =
      uiState.selection ??
      (uiState.activeCell ? { type: 'cell', range: { start: uiState.activeCell, end: uiState.activeCell } } : null);
    // 変更(1.12.0 の実アプリの点検 RC1-04 / RC4-08): 1 セルだけのコピーには見出しを付けません(1 つの値をチャットや入力欄へ
    //   写すいつもの操作で、見出しの行が付いていた)。
    // 変更(1.16.0 の実アプリの点検 CS3-01): 1 つの結合のセルも 1 セル(見出しを付けない)。
    const singleSpan = isSingleSpanSelection(current.cellSpans?.current(), selection);
    const singleCell =
      (selection !== null &&
        selection.type === 'cell' &&
        selection.range.start.row === selection.range.end.row &&
        selection.range.start.col === selection.range.end.col) ||
      singleSpan;
    const withHeaders = !cut && current.copyHeaders === true && !singleCell;
    const { text, header } = serializeCopyText(current, selection, withHeaders);
    if (!text) {
      return;
    }
    // 変更(1.12.0 / 書式つきコピー): copyFormat="rich" なら text/html も一緒に書きます(書けない大きさ・行の無い範囲は文字だけ)。
    //   表を作る途中で例外になったら(valueFormatter / チップの関数が投げたなど)、文字だけを書きます(コピーそのものは止めない)。
    let html: string | null = null;
    if (current.richCopy) {
      try {
        html = buildRichHtml(current, current.richCopy, selection, withHeaders);
      } catch (error) {
        if (process.env.NODE_ENV !== 'production') {
          console.error(
            '[SpreadsheetGrid] 書式つきのコピー(copyFormat="rich")の表を作れなかったため、文字だけをコピーしました。\n' +
              '[SpreadsheetGrid] Could not build the rich copy (copyFormat="rich"); copied the text only.',
            error,
          );
        }
      }
    }
    const written = current.richCopy && html !== null
      ? await current.richCopy.writeRichToClipboard(text, html)
      : await writeTextToClipboard(text);
    if (written && selection) {
      if (header === null) {
        ownCopyHeader = null;
      } else {
        const normalizedText = normalizeClipboardTextForCompare(text);
        ownCopyHeader = { selection, header, length: normalizedText.length, fingerprint: textFingerprint(normalizedText) };
      }
      if (singleSpan) {
        const normalizedText = normalizeClipboardTextForCompare(text);
        ownCopySpan = { length: normalizedText.length, fingerprint: textFingerprint(normalizedText) };
      } else {
        ownCopySpan = null;
      }
      const cutSource = cut ? buildCutSource(current, selection, text) : undefined;
      if (cutSource === undefined) {
        current.onCopied?.(selection);
      } else {
        current.onCopied?.(selection, cutSource);
      }
    }
  };

  // 追加(1.19.0 / 複数の範囲): すべての範囲の行が同じなら左から列を、列が同じなら上から行をつなぎます(範囲の間の列・行は
  //   出さない。行・列の範囲は表の全体の長方形)。つなげない範囲と切り取りは案内だけ(クリップボードと点線は変えない)。
  //   見出し(copyHeaders)と書式つきのコピーは 1 つの範囲と同じ。書式つきの表に結合は書きません。
  const copyRanges = async (
    current: ClipboardControllerArgs<T>,
    multiRange: MultiRangeClipboardParts,
    ranges: readonly NonNullable<GridSelection>[],
    cut: boolean,
  ) => {
    const { rowModel, visibleColumns } = current;
    const plan = cut ? null : multiRange.planRangeJoin(ranges, getSelectableRowCount(rowModel), visibleColumns.length);
    if (plan === null) {
      current.onMultiRangeUnavailable?.(cut ? 'cut' : 'copy');
      return;
    }
    const columns: GridColumn<T>[] = [];
    for (const [start, end] of plan.colRuns) {
      columns.push(...visibleColumns.slice(start, end + 1));
    }
    const copyColumns = filterClipboardColumns(columns);
    const body = serializeWholeGridToTsv(current, copyColumns, plan.rowRuns);
    if (!body) {
      return;
    }
    const header =
      current.copyHeaders === true && copyColumns.length > 0
        ? buildClipboardHeaderText(resolveClipboardHeaderLayout(current.columnGroupTree, copyColumns), copyColumns)
        : null;
    const text = header === null ? body : `${header}\n${body}`;
    let html: string | null = null;
    if (current.richCopy) {
      try {
        html = buildRichHtml(current, current.richCopy, null, header !== null, { columns: copyColumns, rowRuns: plan.rowRuns });
      } catch {
        html = null;
      }
    }
    const written = current.richCopy && html !== null
      ? await current.richCopy.writeRichToClipboard(text, html)
      : await writeTextToClipboard(text);
    if (!written) {
      return;
    }
    const last = ranges[ranges.length - 1]!;
    if (header === null) {
      ownCopyHeader = null;
    } else {
      const normalizedText = normalizeClipboardTextForCompare(text);
      ownCopyHeader = { selection: last, header, length: normalizedText.length, fingerprint: textFingerprint(normalizedText) };
    }
    ownCopySpan = null;
    current.onCopied?.(last, undefined, ranges);
  };

  const handleCopy = (scope?: ClipboardScope) => copySelection(false, scope);
  const handleCut = (scope?: ClipboardScope) => copySelection(true, scope);

  // 追加(1.10.0 / 切り取り): 貼る文字が今生きている切り取りの文字なら、その切り取り。元の行と列が切り取ったときのままで、元の
  //   セルの文字も切り取ったときのまま(別の操作で変えていない)ときだけです。それ以外(ほかのアプリでコピーし直した・元を
  //   変えた・行を消した)はふつうの貼り付け。
  const resolveLiveCut = (current: ClipboardControllerArgs<T>, text: string): GridCutSource | null => {
    const copied = current.getLiveCopiedRange?.() ?? null;
    const cut = copied?.cut;
    if (copied === null || cut === undefined) {
      return null;
    }
    const normalized = normalizeClipboardTextForCompare(text);
    if (normalized !== normalizeClipboardTextForCompare(cut.text)) {
      return null;
    }
    const { rowModel, visibleColumns } = current;
    if (cut.endRow >= rowModel.getRowCount() || cut.endCol >= visibleColumns.length) {
      return null;
    }
    for (let offset = 0; offset < cut.rowKeys.length; offset += 1) {
      const viewIndex = cut.startRow + offset;
      const key = rowModel.getRow(viewIndex) == null ? undefined : rowModel.getRowKey(viewIndex);
      if (key !== cut.rowKeys[offset]) {
        return null;
      }
    }
    for (let offset = 0; offset < cut.columnKeys.length; offset += 1) {
      if (visibleColumns[cut.startCol + offset]?.key !== cut.columnKeys[offset]) {
        return null;
      }
    }
    return normalizeClipboardTextForCompare(serializeCopyText(current, copied.selection).text) === normalized ? cut : null;
  };

  // 追加(1.12.0 / copyHeaders): このグリッドでコピーした見出しつきの文字をこのグリッドへ貼るときは、先頭の見出しの行を飛ばし
  //   ます(見出しが値として入らない)。
  // 変更(1.12.0 のレビュー): 貼る文字がコピーした文字そのものときだけ(ほかのアプリで同じ見出しから始まる文字をコピーし直した
  //   ときに、その 1 行目を落とさない)。
  // 変更(1.12.0 の実アプリの点検 RC2-02): 点線が出ているかに関係なく、コピーした文字そのものなら飛ばします(Esc や編集で点線が
  //   消えた後・点線を描かない /lite の構成で、見出しが値として 1 行多く入っていた)。
  const stripOwnCopyHeader = (text: string): string => {
    const own = ownCopyHeader;
    if (own === null) {
      return text;
    }
    const normalizedPaste = normalizeClipboardTextForCompare(text);
    if (normalizedPaste.length !== own.length || textFingerprint(normalizedPaste) !== own.fingerprint) {
      return text;
    }
    const normalized = text.replace(/\r\n?/g, '\n');
    const prefix = `${own.header}\n`;
    return normalized.startsWith(prefix) ? normalized.slice(prefix.length) : text;
  };

  // 追加(1.10.0 のレビュー RA-5): 切り取りは文字を通した移動なので、元のセルの値が文字から同じ値へ戻らないとき(配列・
  //   オブジェクト・Date・formatClipboardValue で形を変えた値)は元を空にしません(ふつうの貼り付け = コピーと同じ)。
  //   空にする元のセル(skipCell でなく、書けて、空でない)だけを見ます。数と数の文字のように文字が同じなら戻ったとみなします
  //   (ふつうの貼り付けと同じ型の変わり方で、値は失わない)。
  const cutValuesRoundTrip = (
    current: ClipboardControllerArgs<T>,
    cut: GridCutSource,
    skipCell: (viewIndex: number, colIndex: number) => boolean,
  ): boolean => {
    const { rowModel, visibleColumns, readOnly, canEditCell } = current;
    for (let viewIndex = cut.startRow; viewIndex <= cut.endRow; viewIndex += 1) {
      const row = rowModel.getRow(viewIndex);
      if (row == null) {
        continue;
      }
      for (let colIndex = cut.startCol; colIndex <= cut.endCol; colIndex += 1) {
        const column = visibleColumns[colIndex];
        if (column === undefined || skipCell(viewIndex, colIndex)) {
          continue;
        }
        if (!isViewCellEditable({ readOnly, canEditCell }, rowModel, viewIndex, colIndex, row, column)) {
          continue;
        }
        const value = getCellValue(row, column);
        if (value == null || value === '') {
          continue;
        }
        // 追加(1.11.0 / 複数選択): 複数選択のセルの配列は、文字から同じ中身へ戻れば空にできます。
        const multi = isMultiSelectCell(column, row);
        if (typeof value === 'object' && !multi) {
          return false;
        }
        const separator = current.localeTexts?.multiSelectSeparator;
        const parsed = resolveCellParser(column, separator)(formatCellClipboardText(column, value, row, separator), row);
        if (multi) {
          if (!isSameMultiSelectValue(parsed, value)) {
            return false;
          }
          continue;
        }
        if (!Object.is(parsed, value) && (typeof parsed === 'object' || String(parsed) !== String(value))) {
          return false;
        }
      }
    }
    return true;
  };

  const handlePaste = (event: ClipboardEventLike) => {
    if (args === null) {
      return;
    }
    // 追加(audit RD-2): セル編集中、またはエディタ / renderCell / renderHeader 内の入力要素が発火元の
    //   paste はその要素のネイティブ貼り付けに委ねます(keydown 側の editingCell ガードと同じ扱い。
    //   従来はここで preventDefault + セル範囲貼り付けが走り、input には貼り付かず rows が直接
    //   書き換わっていました)。
    //   変更(Solid 版 段階 0-1 の見直し): 編集中かは描いた時点か今のどちらか(controllers/liveUiState)。
    if (isEditingAtEvent(args) || shouldIgnoreGridKeydown(resolvePasteGuardTarget(event.target ?? null))) {
      return;
    }
    const rawText = event.clipboardData?.getData('text/plain') ?? '';
    if (pasteRawText(rawText, undefined)) {
      event.preventDefault();
    }
  };

  // 追加(1.18.0 / 右クリックの標準の項目): メニューから読んだ文字の貼り付け(発火元の要素は見ない。編集中は貼らない)。
  const pasteText = (text: string, scope?: ClipboardScope): boolean => {
    if (args === null || isEditingAtEvent(args)) {
      return false;
    }
    return pasteRawText(text, scope);
  };

  // 変更(1.18.0): Ctrl+V の貼り付けとメニューの貼り付けの共通の本体です(貼る準備ができたら true。呼ぶ側が既定の動作を止める)。
  const pasteRawText = (rawText: string, scope: ClipboardScope | undefined): boolean => {
    if (args === null) {
      return false;
    }
    const current = args;
    const {
      rows,
      rowModel,
      columns,
      visibleColumns,
      readOnly,
      canEditCell,
      rowKeyGetter,
      createRow,
      createOverflowColumn,
      onRowsChange,
      onColumnsChange,
      applyServerSideCellEdits,
      onPasteSkipped,
      localeTexts,
      pasteFillsSelection = true,
      dispatch,
    } = args;
    const uiState = withClipboardScope(readLiveUiState(args), scope);
    if (
      readOnly ||
      (!onRowsChange && !applyServerSideCellEdits) ||
      !uiState.activeCell
    ) {
      return false;
    }

    if (!rawText) {
      return false;
    }

    const text = stripOwnCopyHeader(rawText);

    const parsedMatrix = collapseOwnSpanCopy(text, parseClipboardText(text));
    if (parsedMatrix.length === 0) {
      return true;
    }
    // 追加(1.19.0 / 複数の範囲): 範囲を足していれば、1 つのセルのコピーだけをすべての範囲へ書きます(pasteFillsSelection)。
    //   ほか(2 セル以上・切り取りの貼り付け・範囲いっぱいにしない表)は案内だけ。選択はそのまま(書いた範囲を選び直さない)。
    if (current.multiRange !== undefined && uiState.extraSelections !== undefined) {
      const single = parsedMatrix.length === 1 && parsedMatrix[0]!.length === 1;
      if (!single || !pasteFillsSelection || resolveLiveCut(current, text) !== null) {
        current.onMultiRangeUnavailable?.('paste');
        return true;
      }
      const skippedCells: GridPasteSkippedCell<T>[] = [];
      const spanIndex = current.cellSpans?.current();
      current.multiRange.fillRangesWithText<T>({
        ranges: getSelectionRanges(uiState),
        text: parsedMatrix[0]![0]!,
        rows,
        rowModel,
        columns: visibleColumns,
        canWriteCell: (viewIndex, colIndex, row, column) =>
          isViewCellEditable({ readOnly, canEditCell }, rowModel, viewIndex, colIndex, row, column),
        isCoveredCell: spanIndex?.active
          ? (viewIndex, colIndex) => {
              const span = spanIndex.getSpan(viewIndex, colIndex);
              return span !== null && (span.top !== viewIndex || span.left !== colIndex);
            }
          : undefined,
        validationTexts: localeTexts,
        onSkip: onPasteSkipped
          ? (skip) => skippedCells.push(toSkippedCell(skip, skip.rowIndex, rowModel.getRowKey(skip.rowIndex) ?? skip.rowIndex, rowModel.pageStart))
          : undefined,
        onRowsChange,
        applyServerSideCellEdits,
      });
      const cells = skippedCells.filter((cell) => !(cell.reason === 'readOnly' && cell.text === ''));
      if (cells.length > 0) {
        onPasteSkipped?.({ cells });
      }
      return true;
    }
    // 追加(1.10.0 / Excel のキー): このグリッドで切り取った文字なら、貼った後に元のセルを空にします(貼り付けと同じ 1 回の
    //   変更 = 元に戻すも 1 回)。範囲いっぱいへの繰り返しはしません(Excel と同じく起点から 1 回)。
    const cut = resolveLiveCut(current, text);
    // 追加(1.2.0 / A-08): 1 セル(と、範囲がコピーの大きさの倍数)のコピーは選んだ範囲いっぱいに繰り返します(Excel と同じ)。
    //   起点は今までどおり範囲の左上で、繰り返した文字はちょうど範囲のデータのセルに収まります(logic/pasteFill)。
    const expandedMatrix = pasteFillsSelection && cut === null
      ? expandPasteMatrixToSelection(parsedMatrix, uiState.selection, uiState.activeCell, rowModel, visibleColumns)
      : null;
    // 変更(1.2.0 の見直し QG-2): serverSide で範囲にまだ読み込んでいない行があるときは埋めず、今までどおり 1 回だけ貼ります
    //   (読み込んだ行にだけ書くと、全選択して貼ったのに大半の行が書かれず、知らせも無かった)。
    const matrix =
      expandedMatrix !== null && applyServerSideCellEdits && selectionHasUnloadedRows(uiState.selection, rowModel)
        ? parsedMatrix
        : (expandedMatrix ?? parsedMatrix);
    // 追加(1.1.0 / AP-09): 書かなかったセル(通知があるときだけ集める)。書き込みと選択を済ませてから 1 回だけ知らせます。
    const skipped: GridPasteSkippedCell<T>[] | null = onPasteSkipped ? [] : null;
    // 変更(1.3.0 / Solid 版の品質の段 2 S9-04): 編集できないセルへ貼った空の文字は数えません(Excel の範囲の空のセルが
    //   計算列などに重なると「書かなかった」に入り、利用者から見て書かれなかったデータより多い件数になっていた)。
    const notifySkipped = () => {
      const cells = skipped?.filter((cell) => !(cell.reason === 'readOnly' && cell.text === ''));
      if (cells !== undefined && cells.length > 0) {
        onPasteSkipped?.({ cells });
      }
    };

    const maxPasteWidth = matrix.reduce(
      (max, currentRow) => Math.max(max, currentRow.length),
      0,
    );
    if (maxPasteWidth === 0) {
      return true;
    }

    const pasteAnchor = resolvePasteAnchor(uiState.selection, uiState.activeCell);
    // 起点の行は先頭のデータ行から(先頭がラベル行・グループ行なら次のデータ行)、列は合成列でない最初の列から。
    // 変更(1.0.1 のレビュー RA-2): 範囲の選択(全選択を含む)の左上にも当てます。左上がラベル行 / グループ行だと貼り付けが
    //   何もせず、全選択 / 行の選択の後はアクティブセルが合成列(行ドラッグの掴み手など)に乗っていた。
    const anchor = {
      row: findFirstPasteRow(rowModel, pasteAnchor.row),
      col: resolvePasteColumnIndexes(visibleColumns, pasteAnchor.col, 1)[0] ?? pasteAnchor.col,
    };
    const startFilteredRowIndex = anchor.row;
    const startColIndexForEdits = anchor.col;
    // 追加(FC-03): 貼り付けの最後の列。合成列は 1 列と数えないので、範囲の右端は合成列を飛ばした位置です。
    const pasteColumnIndexes = resolvePasteColumnIndexes(visibleColumns, startColIndexForEdits, maxPasteWidth);
    const lastPasteColIndex = pasteColumnIndexes[pasteColumnIndexes.length - 1] ?? startColIndexForEdits;
    // 追加(label-row ③): ラベル行(getLabelRow)を読み飛ばした貼り付け先の view index 列です。ラベル行が
    //   無ければ startRow からの連番(= 従来どおり)。行オフセット k の行は pasteTargets[k]。
    // 変更(AP-04): グループ行も読み飛ばします(ラベル行と同じ)。
    const hasSkippedRows = rowModel.getLabelRow !== undefined || rowModel.getGroupRow !== undefined;
    const pasteTargets = hasSkippedRows
      ? resolvePasteTargetViewIndexes(rowModel, startFilteredRowIndex, matrix.length)
      : null;
    const targetViewIndex = (viewIndex: number): number =>
      pasteTargets ? pasteTargets[viewIndex - startFilteredRowIndex] : viewIndex;
    const lastTargetViewIndex = pasteTargets
      ? pasteTargets[pasteTargets.length - 1]
      : anchor.row + Math.max(matrix.length - 1, 0);

    // 追加(1.10.0 / 切り取り): 空にする元のセルの決まり(Delete と同じ = 編集できないセルは残す)。貼り付け先と重なるセル、
    //   データでない行(ラベル行・グループ行・読み込んでいない行)、コピーに入れなかった行(isRowExportable)、合成列は残します。
    const cutSelection: GridSelection =
      cut === null
        ? null
        : { type: 'cell', range: { start: { row: cut.startRow, col: cut.startCol }, end: { row: cut.endRow, col: cut.endCol } } };
    let skipCutCell: ((viewIndex: number, colIndex: number) => boolean) | undefined;
    if (cut !== null) {
      const destinationRows = new Set<number>();
      for (let offset = 0; offset < matrix.length; offset += 1) {
        destinationRows.add(targetViewIndex(startFilteredRowIndex + offset));
      }
      const destinationCols = new Set(pasteColumnIndexes);
      const isRowIncluded = rowIncludedFilter(current);
      skipCutCell = (viewIndex, colIndex) => {
        if (destinationRows.has(viewIndex) && destinationCols.has(colIndex)) {
          return true;
        }
        const column = visibleColumns[colIndex];
        if (column === undefined || isSyntheticColumnKey(column.key)) {
          return true;
        }
        const row = rowModel.getRow(viewIndex);
        if (row == null || rowModel.getLabelRow?.(viewIndex) !== undefined || rowModel.getGroupRow?.(viewIndex) !== undefined) {
          return true;
        }
        const aggregates = rowModel.getTreeRow?.(viewIndex)?.aggregates;
        if (aggregates !== undefined && column.key in aggregates) {
          return true;
        }
        return isRowIncluded !== undefined && !isRowIncluded(row, viewIndex);
      };
    }
    // 追加(1.10.0 のレビュー RA-1 / RB-2): 切り取りの元を空にするのは、貼った空でない文字がすべて貼り付け先に書けたとき
    //   (かすでに同じ値だったとき)だけです。書けないセル(読み取り専用・検査で拒んだ)・表の外(行や列を足せない)に
    //   はみ出した文字が 1 つでもあれば、元は残してふつうの貼り付けにします(元だけが消えて値を失わない)。
    let cutBlocked = cut !== null && skipCutCell !== undefined && !cutValuesRoundTrip(current, cut, skipCutCell);
    const noteCutSkip = (text: string) => {
      if (cut !== null && text !== '') {
        cutBlocked = true;
      }
    };
    // 貼る文字のうち、書く先の無い(行か列が表の外の)空でない文字があるか。
    const hasTextOutside = (isRowOutside: (rowOffset: number) => boolean, columnCount: number): boolean =>
      matrix.some((matrixRow, rowOffset) =>
        matrixRow.some(
          (text, colOffset) =>
            text !== '' && (isRowOutside(rowOffset) || (pasteColumnIndexes[colOffset] ?? columnCount) >= columnCount),
        ),
      );

    if (applyServerSideCellEdits) {
      const edits = buildClipboardCellEdits(
        (viewIndex) => rowModel.getRow(targetViewIndex(viewIndex)),
        visibleColumns,
        matrix,
        startFilteredRowIndex,
        startColIndexForEdits,
        (viewIndex, colIndex, row, column) =>
          isViewCellEditable({ readOnly, canEditCell }, rowModel, targetViewIndex(viewIndex), colIndex, row, column),
        skipped !== null || cut !== null
          ? (skip) => {
              noteCutSkip(skip.text);
              if (skipped === null) {
                return;
              }
              const viewIndex = targetViewIndex(skip.rowIndex);
              skipped.push(toSkippedCell(skip, viewIndex, rowModel.getRowKey(viewIndex) ?? viewIndex, rowModel.pageStart));
            }
          : undefined,
        localeTexts,
      ).map((edit) => ({ ...edit, viewIndex: targetViewIndex(edit.viewIndex) }));
      // 読み込んでいない行・表の外の行と列へ貼る文字があれば、元は空にしません。
      if (
        cut !== null &&
        hasTextOutside((rowOffset) => {
          const target = targetViewIndex(startFilteredRowIndex + rowOffset);
          return target >= rowModel.getRowCount() || rowModel.getRow(target) == null;
        }, visibleColumns.length)
      ) {
        cutBlocked = true;
      }
      // 追加(1.10.0 / 切り取り): 元のセルを空にする書き込みも同じ 1 回の書き戻しへ。
      const clearEdits =
        cutSelection === null || cutBlocked
          ? []
          : buildClearCellEdits({
              getRow: (viewIndex) => rowModel.getRow(viewIndex),
              columns: visibleColumns,
              selection: cutSelection,
              activeCell: null,
              viewRowCount: rowModel.getRowCount(),
              canWriteCell: (viewIndex, colIndex, row, column) =>
                isViewCellEditable({ readOnly, canEditCell }, rowModel, viewIndex, colIndex, row, column),
              skipCell: skipCutCell,
            });
      if (edits.length > 0 || clearEdits.length > 0) {
        applyServerSideCellEdits([...clearEdits, ...edits]);
      }
      const serverSideEndRow = clamp(
        lastTargetViewIndex,
        0,
        Math.max(rowModel.getRowCount() - 1, 0),
      );
      const serverSideEndCol = clamp(
        lastPasteColIndex,
        0,
        Math.max(visibleColumns.length - 1, 0),
      );
      dispatch(gridActions.startSelection(anchor));
      dispatch(
        gridActions.updateSelection({ row: serverSideEndRow, col: serverSideEndCol }),
      );
      dispatch(gridActions.endSelection());
      dispatch(gridActions.activateCell(anchor));
      if (cut !== null) {
        current.onCutPasted?.();
      }
      // 変更(1.1.0 / AP-09 の見直し): clientSide と同じく、書き込みと選択を済ませてから知らせます(通知の中で選択を変えても
      //   上書きされない)。
      notifySkipped();
      return true;
    }
    if (!onRowsChange) {
      return true;
    }

    // 追加(1.10.0 / 入力行): 入力行(最後のビュー行)はデータの行に数えず、そこから先は末尾へ足す行です。入力行から貼ると、
    //   貼った行数だけすぐ行になります(下書きを通さない。最初の行は入力行の下書き / createRow で作った行を使う)。
    const entry = rowModel.newRow;
    const fromEntry = entry !== undefined && startFilteredRowIndex >= entry.index;
    const startOriginalRowIndex = rowModel.getSourceIndex(startFilteredRowIndex);
    if (startOriginalRowIndex === undefined && !fromEntry) {
      return true;
    }
    const startColIndex = anchor.col;

    const workingRows = [...rows];
    const workingColumns = [...visibleColumns];
    const viewRowCountForPaste = entry !== undefined ? entry.index : rowModel.getRowCount();
    const appendBaseSource = workingRows.length;
    // view index → source index(ペーストで行が増える分は末尾へ追記した source index を割り当て)。
    // 変更(label-row ③): ラベル行を読み飛ばした貼り付け先(targetViewIndex)で解決します。
    const resolveSourceIndex = (viewIndex: number): number | undefined => {
      const target = targetViewIndex(viewIndex);
      return target < viewRowCountForPaste
        ? rowModel.getSourceIndex(target)
        : appendBaseSource + (target - viewRowCountForPaste);
    };

    // 末尾追記が要る行数: 貼り付け先のうち view 行数を超えるぶん。
    // 変更(audit L-05): 旧式 `startOriginalRowIndex + matrix.length` は view = source(恒等 order)を
    //   前提にしており、ソート / フィルター中は view 末尾を超えた行が追記されず静かに捨てられていた。
    //   ラベル行経路と同じ「view 行数を超えたぶんを末尾へ追記」に統一する(恒等 order では同値)。
    // 変更(1.15.0 のレビュー): ページ送りの途中のページでは足しません(下端から先は次のページの行。はみ出した文字は書かない)。
    const appendCount = rowModel.pageHasMore === true ? 0 : Math.max(lastTargetViewIndex + 1 - viewRowCountForPaste, 0);
    const requiredOriginalRowCount = workingRows.length + appendCount;
    // 入力行から貼るときは、入力行の行(下書き / 作った行)を最初に足す行にします。
    const entryRow = fromEntry && appendCount > 0 ? entry?.peekRow() : undefined;
    if (requiredOriginalRowCount > workingRows.length && createRow) {
      if (entryRow !== undefined) {
        workingRows.push(entryRow);
      }
      while (workingRows.length < requiredOriginalRowCount) {
        workingRows.push(createRow());
      }
    }

    const requiredColumnCount = lastPasteColIndex + 1;
    // 変更(1.3.0 / S1-03): 足した列(overflow 列)は、セルを書いたときだけ onColumnsChange で返します(下)。
    const overflowColumns: GridColumn<T>[] = [];
    if (requiredColumnCount > workingColumns.length) {
      if (onColumnsChange && createOverflowColumn) {
        // 変更(audit L-01): overflow 列は書き込み用の workingColumns(視覚順 + 合成列)と、consumer へ
        //   返す列定義の両方へ足す。返すのは consumer の columns(論理順・非表示列込み)+ overflow 列で、
        //   旧実装のように視覚順の可視列 + 合成列を返して非表示列を消したり合成列を混入させない。
        while (workingColumns.length < requiredColumnCount) {
          const overflowColumn = createOverflowColumn(workingColumns.length);
          workingColumns.push(overflowColumn);
          overflowColumns.push(overflowColumn);
        }
      }
    }

    // 貼り付け先の行キー(末尾へ足す行は rowKeyGetter か rows の index)。
    const pasteRowKey = (viewIndex: number, row: T, originalRowIndex: number): GridRowKey =>
      (viewIndex < viewRowCountForPaste
        ? rowModel.getRowKey(viewIndex)
        : (rowKeyGetter?.(row, originalRowIndex) ?? originalRowIndex)) ?? originalRowIndex;

    // 追加(1.16.0 の別視点のレビュー H1): 結合に隠れたセル(縦の結合の 2 行目以降・横の結合の右の列)へは書きません(書いても
    //   結合の決まりで捨てられる)。そのセルに残る値(縦の結合は貼り付けた左上の文字か今の値、横の結合は自分の今の値)と違う
    //   空でない文字は「書かなかった」('readOnly')として知らせ、切り取りの元も空にしません(貼った値を失わない)。
    const coveredTexts = resolveCoveredPasteTexts(current, matrix, startFilteredRowIndex, pasteColumnIndexes, targetViewIndex, viewRowCountForPaste);
    const nextRows = applyClipboardMatrixToRows(
      workingRows,
      resolveSourceIndex,
      workingColumns,
      matrix,
      startFilteredRowIndex,
      startColIndex,
      // 変更(audit RD-4): canEditCell の rowIndex はビュー行 index(表示 / 編集開始と同じ)。末尾へ追加される行は
      //   追加後の位置(view 行数以降)と、元 rows の index / rowKeyGetter の値を渡します。
      (originalRowIndex, colIndex, row, column, filteredRowIndex) => {
        const viewIndex = targetViewIndex(filteredRowIndex);
        if (coveredTexts !== null && coveredTexts.has(`${viewIndex}:${colIndex}`)) {
          return false;
        }
        // 変更(1.15.0 / ページ送り): 利用側へ渡す行の番号は全ページの通し番号。
        return isCellEditable({ readOnly, canEditCell }, viewIndex + (rowModel.pageStart ?? 0), colIndex, row, column, {
          sourceRowIndex: originalRowIndex,
          rowKey: pasteRowKey(viewIndex, row, originalRowIndex),
        });
      },
      skipped !== null || cut !== null
        ? (skip) => {
            const covered = coveredTexts?.get(`${targetViewIndex(skip.rowIndex)}:${skip.colIndex}`);
            if (covered !== undefined && (skip.text === '' || skip.text === covered)) {
              return;
            }
            noteCutSkip(skip.text);
            if (skipped === null) {
              return;
            }
            const viewIndex = targetViewIndex(skip.rowIndex);
            const sourceIndex = skip.sourceRowIndex ?? viewIndex;
            skipped.push(toSkippedCell(skip, viewIndex, pasteRowKey(viewIndex, skip.row, sourceIndex), rowModel.pageStart));
          }
        : undefined,
      localeTexts,
    );

    // 変更(1.0.2 / 2026-11-09 実アプリの総点検 C-02): 選択範囲は実際に書いた範囲まで。行を足せない(createRow が無い)・列を
    //   足せない(createOverflowColumn が無い)ときに、表の外へはみ出した範囲(無い行 / 列)を選んでいた。
    // 変更(1.3.0 / S1-03): 1 つのセルも書かなかった(書けるセルが無い)ときは、行も列も足さず onRowsChange も呼びません
    //   (履歴も積まない。Delete キーと同じ)。足さなかった行 / 列のセルは表の外なので、書かなかったセルにも数えません。
    //   表の中の書かなかったセルの知らせ(onPasteSkipped)と選択の移動はいつもどおり。
    const wrote = nextRows !== workingRows;
    // 追加(1.10.0 / 切り取り): 貼った後に元のセルを空にします(貼り付け先と重なるセルは貼り付けが書いたまま)。貼り付けと同じ
    //   1 回の onRowsChange(元に戻すも 1 回)。行を足せない・列を足せないではみ出した文字があれば空にしません(RA-1)。
    if (
      cut !== null &&
      hasTextOutside((rowOffset) => {
        const source = resolveSourceIndex(startFilteredRowIndex + rowOffset);
        return source === undefined || source >= workingRows.length;
      }, workingColumns.length)
    ) {
      cutBlocked = true;
    }
    const pastedRows = wrote ? nextRows : rows;
    const finalRows =
      cutSelection === null || cutBlocked
        ? pastedRows
        : clearCellsInSelection({
            rows: pastedRows,
            resolveSourceIndex: (viewIndex) => rowModel.getSourceIndex(viewIndex),
            columns: visibleColumns,
            selection: cutSelection,
            activeCell: null,
            viewRowCount: rowModel.getRowCount(),
            canWriteCell: (_originalRowIndex, colIndex, row, column, viewIndex) =>
              isViewCellEditable({ readOnly, canEditCell }, rowModel, viewIndex, colIndex, row, column),
            skipCell: skipCutCell,
          }).nextRows;
    if (!wrote && skipped !== null) {
      const inside = skipped.filter(
        (cell) => cell.rowIndex < viewRowCountForPaste && cell.colIndex < visibleColumns.length,
      );
      skipped.length = 0;
      skipped.push(...inside);
    }
    const endRow = clamp(
      lastTargetViewIndex,
      0,
      Math.max(wrote && workingRows.length > rows.length ? lastTargetViewIndex : viewRowCountForPaste - 1, 0),
    );
    // 修正(audit C-12): 選択範囲の幅は serverSide 経路と同じく最も長い行の幅にします(先頭行が他の行より短い TSV
    //   (`a\nb\tc` 等)で、実際に貼り付けた範囲より狭くなっていた)。
    const endCol = clamp(lastPasteColIndex, 0, Math.max((wrote ? workingColumns : visibleColumns).length - 1, 0));

    // 追加(1.16.0 の実アプリの点検 CS3-01): 縦の結合のほかの行へ写すのは、貼った範囲と貼る前の選択(結合を含むように広げた範囲)
    //   の中の行だけ(下の別の結合の左上まで届いたときに、貼っていない行まで書き換えない)。
    const selected = uiState.selection;
    const writeArea: CellSpanRect = { top: anchor.row, bottom: endRow, left: anchor.col, right: endCol };
    if (selected?.type === 'cell') {
      const { start, end } = selected.range;
      writeArea.top = Math.min(writeArea.top, start.row, end.row);
      writeArea.bottom = Math.max(writeArea.bottom, start.row, end.row);
      writeArea.left = Math.min(writeArea.left, start.col, end.col);
      writeArea.right = Math.max(writeArea.right, start.col, end.col);
    } else if (selected?.type === 'row') {
      writeArea.top = Math.min(writeArea.top, selected.startRow, selected.endRow);
      writeArea.bottom = Math.max(writeArea.bottom, selected.startRow, selected.endRow);
      writeArea.left = 0;
      writeArea.right = Math.max(writeArea.right, visibleColumns.length - 1);
    } else if (selected?.type === 'col') {
      writeArea.top = 0;
      writeArea.bottom = Math.max(writeArea.bottom, rowModel.getRowCount() - 1);
      writeArea.left = Math.min(writeArea.left, selected.startCol, selected.endCol);
      writeArea.right = Math.max(writeArea.right, selected.startCol, selected.endCol);
    }
    const scopeWrites = current.cellSpans?.scopeWrites;
    const commitRows = (next: T[]) => {
      if (scopeWrites) {
        scopeWrites(writeArea, () => onRowsChange(next));
      } else {
        onRowsChange(next);
      }
    };
    if (wrote) {
      // 追加(1.10.0 / 入力行): 足した行は選択の範囲に入れます(親が描き直すまで入力行の先まで選べるように、範囲を決める前に)。
      if (entry !== undefined && workingRows.length > rows.length) {
        if (entryRow !== undefined) {
          entry.takeRow();
        }
        entry.noteAppended(workingRows.length - rows.length);
      }
      if (overflowColumns.length > 0) {
        onColumnsChange?.(columns ? [...columns, ...overflowColumns] : workingColumns);
      }
      commitRows(finalRows);
    } else if (finalRows !== rows) {
      // 追加(1.10.0 / 切り取り): 貼り付け先がすでに同じ値で書かなかったときも、元のセルを空にした変更は書きます(足した行は捨てる)。
      commitRows(finalRows);
    }
    dispatch(gridActions.startSelection(anchor));
    dispatch(gridActions.updateSelection({ row: endRow, col: endCol }));
    dispatch(gridActions.endSelection());
    dispatch(gridActions.activateCell(anchor));
    if (cut !== null) {
      current.onCutPasted?.();
    }
    notifySkipped();
    return true;
  };

  return { update, handleCopy, handleCut, handlePaste, pasteText };
};