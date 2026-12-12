// 追加(1.10.0 / 入力行): 入力行(newRow)の小さな部品です(本体。入力行の口 RowModel.newRow は機能の部品
//   engine/newRowController が作り、ここは行モデルから読むだけの関数と、範囲の選択を入力行の外へ寄せる決まり)。
//   - 入力行は最後のビュー行で、getRow は undefined(データの行としては数えない = 件数・集計・コピー・検索・エクスポートに
//     入らない)。編集の経路だけが resolveEditRow で下書きの行を読みます。
//   - 範囲の選択・全選択・行の選択は入力行を含めません(入力行にはアクティブセルだけが入る)。
import type { CellCoord, GridColumn, GridRowKey, GridSelection, GridUiState, RowModel } from '../model/gridTypes.unbound';
import { isColumnEditable } from '../utils/permissions';
import { isSyntheticColumnKey } from './detailRow';
import { resolveStaticColumnEditor } from './columnEditor';

// 入力行の行キー(React の key・編集の同一性・確定の後の移動先・まだ行の無い入力行の getRowKey)。利用側のキーと重ならない
//   文字にしてあります。入力行に行(createRow で作った行 / 下書き)があるときの getRowKey は、その行の rowKeyGetter の値です
//   (renderCell / canEditCell / cellClassName の ctx.rowKey。行になった後も同じキー)。
export const NEW_ROW_KEY: GridRowKey = '__ssg_new_row__';

// 入力行のビュー行か。
export const isNewRowAt = <T,>(rowModel: Pick<RowModel<T>, 'newRow'>, viewIndex: number): boolean =>
  rowModel.newRow !== undefined && rowModel.newRow.index === viewIndex;

// 編集に使う行(データの行。入力行なら下書き / createRow で作った行)。入力行で初めて編集するときに createRow を 1 回呼びます。
//   columnEditable に false を渡すと(列が編集できない)、入力行でも createRow を呼ばずに今の行(無ければ undefined)を返します。
export const resolveEditRow = <T,>(
  rowModel: Pick<RowModel<T>, 'getRow' | 'newRow'>,
  viewIndex: number,
  columnEditable = true,
): T | undefined => {
  const row = rowModel.getRow(viewIndex) as T | undefined;
  if (row !== undefined || !isNewRowAt(rowModel, viewIndex)) {
    return row;
  }
  return columnEditable ? rowModel.newRow?.ensureRow() : rowModel.newRow?.peekRow();
};

// 表示に使う行(createRow を呼ばない)。入力行は下書きか作った行、無ければ undefined。
export const peekEditRow = <T,>(
  rowModel: Pick<RowModel<T>, 'getRow' | 'newRow'>,
  viewIndex: number,
): T | undefined => {
  const row = rowModel.getRow(viewIndex) as T | undefined;
  if (row !== undefined || !isNewRowAt(rowModel, viewIndex)) {
    return row;
  }
  return rowModel.newRow?.peekRow();
};

// 範囲で選べる行の数(入力行を除く)。全選択・「表の全体を選んでいるか」に使います。
export const getSelectableRowCount = <T,>(rowModel: Pick<RowModel<T>, 'getRowCount' | 'newRow'>): number =>
  rowModel.newRow !== undefined ? rowModel.newRow.index : rowModel.getRowCount();

// 範囲の選択を入力行の外へ寄せます(engine の reducer の包みから。入力行の番号 = entry)。
//   - 入力行から始めた範囲(ドラッグ / Shift+クリック / Shift+矢印 / 行の選択)は、アクティブセルの 1 セルにします。
//   - データの行から入力行まで広げた範囲は、最後のデータの行までにします。
//   - 入力行でない範囲を選んでいる間は、アクティブセルを入力行に置きません(最後のデータの行へ)。列の選択はそのまま。
const sameCell = (a: CellCoord | null, b: CellCoord): boolean => a !== null && a.row === b.row && a.col === b.col;

// 追加(1.19.0 / 複数の範囲): 足した範囲は入力行の手前で切り、入力行から始まる範囲は外します(列の範囲はそのまま)。
const confineExtraSelections = (
  extras: readonly NonNullable<GridSelection>[],
  entry: number,
): readonly NonNullable<GridSelection>[] => {
  let changed = false;
  const out: NonNullable<GridSelection>[] = [];
  for (const range of extras) {
    if (range.type === 'cell') {
      const top = Math.min(range.range.start.row, range.range.end.row);
      const bottom = Math.max(range.range.start.row, range.range.end.row);
      if (top >= entry) {
        changed = true;
        continue;
      }
      if (bottom >= entry) {
        changed = true;
        const left = Math.min(range.range.start.col, range.range.end.col);
        const right = Math.max(range.range.start.col, range.range.end.col);
        out.push({ type: 'cell', range: { start: { row: top, col: left }, end: { row: entry - 1, col: right } } });
        continue;
      }
    } else if (range.type === 'row') {
      const top = Math.min(range.startRow, range.endRow);
      const bottom = Math.max(range.startRow, range.endRow);
      if (top >= entry) {
        changed = true;
        continue;
      }
      if (bottom >= entry) {
        changed = true;
        out.push({ type: 'row', startRow: top, endRow: entry - 1 });
        continue;
      }
    }
    out.push(range);
  }
  return changed ? out : extras;
};

export const confineSelectionToDataRows = (input: GridUiState, entry: number): GridUiState => {
  if (entry < 0 || input.selection === null) {
    return input;
  }
  const extras = input.extraSelections;
  const confinedExtras = extras === undefined || extras.length === 0 ? extras : confineExtraSelections(extras, entry);
  const state =
    confinedExtras === extras
      ? input
      : { ...input, extraSelections: confinedExtras !== undefined && confinedExtras.length > 0 ? confinedExtras : undefined };
  const { selection, activeCell } = state;
  if (selection === null) {
    return state;
  }
  const collapse = (cell: CellCoord): GridUiState =>
    sameCell(activeCell, cell) &&
    selection.type === 'cell' &&
    sameCell(selection.range.start, cell) &&
    sameCell(selection.range.end, cell)
      ? state
      : { ...state, selection: { type: 'cell', range: { start: cell, end: cell } }, activeCell: cell };
  let next = selection;
  if (selection.type === 'cell') {
    const { start, end } = selection.range;
    if (start.row >= entry) {
      // 変更(1.10.0 の実アプリの点検 E5-03): アクティブセルだけをデータの行へ移したとき(ハンドルの setActiveCell)は、選択も
      //   そのセルへ置き直します(入力行へ引き戻していたので、入力行にいる間は setActiveCell が効かなかった)。
      return collapse(activeCell !== null && activeCell.row <= entry ? activeCell : { row: entry, col: start.col });
    }
    if (end.row >= entry) {
      next = { type: 'cell', range: { start, end: { row: entry - 1, col: end.col } } };
    }
  } else if (selection.type === 'row') {
    if (selection.startRow >= entry) {
      return collapse(activeCell !== null && activeCell.row < entry ? activeCell : { row: entry, col: activeCell?.col ?? 0 });
    }
    if (selection.endRow >= entry) {
      next = { ...selection, endRow: entry - 1 };
    }
  }
  const pullActive = activeCell !== null && activeCell.row >= entry && next.type !== 'col';
  if (next === selection && !pullActive) {
    return state;
  }
  return {
    ...state,
    selection: next,
    activeCell: pullActive && activeCell !== null ? { row: entry - 1, col: activeCell.col } : activeCell,
  };
};

// 空の入力行に出す文字(列ごと)。placeholder が関数なら列ごと、文字なら最初の編集できる列(firstEditableKey)だけ。
export const resolveNewRowPlaceholder = <T,>(
  placeholder: string | ((column: GridColumn<T>) => string | null | undefined) | undefined,
  defaultText: string,
  column: GridColumn<T>,
  firstEditableKey: string | undefined,
): string | null => {
  if (typeof placeholder === 'function') {
    const text = placeholder(column);
    return text === undefined || text === null || text === '' ? null : text;
  }
  if (column.key !== firstEditableKey) {
    return null;
  }
  const text = placeholder ?? defaultText;
  return text === '' ? null : text;
};

// 入力行の最初の編集できる列(合成列を飛ばし、グリッドの readOnly と列の editable / readOnly で決める。無ければ -1)。
//   focusNewRow() と、下書きの行の最後の列の Tab で次の入力行へ移る先に使います。
export const resolveFirstEditableColIndex = <T,>(columns: readonly GridColumn<T>[], readOnly: boolean | undefined): number =>
    columns.findIndex(
    (column) =>
      !isSyntheticColumnKey(column.key) &&
      // 変更(1.11.0 / 行ごとのエディタ): 行の無い所なので、列の editor で決めます(editorForRow は見ない)。
      resolveStaticColumnEditor(column)?.type !== 'checkbox' &&
      isColumnEditable(readOnly, column),
  );