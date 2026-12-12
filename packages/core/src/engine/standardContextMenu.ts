// 追加(1.18.0 / 右クリックの標準の項目): 標準の項目(params.defaultItems の名前)を項目へ広げ、押したときの動きをつなぎます
//   (React 非依存。React 版・Solid 版の機能 standardContextMenu が作る。標準の項目を使わない構成の初期 JS に入れないため、
//   エンジンには持たせない)。
//   - 項目の動きはどれも今あるキーの処理を呼びます: コピー / 切り取り / 貼り付け = clipboardController(範囲を渡す)、内容を消す =
//     cellCommands.clearSelectedCells(範囲を渡す)、並べ替え = 列メニューの並べ替え、絞り込み = 列フィルターの適用、取り消し =
//     params.revertItems(1.8.0)。新しく書くのは行の挿入と削除(logic/rowInsertDelete)と「この値で絞り込む」の記述子
//     (logic/filterByValue)。
//   - 対象: 対象が選んだ範囲の中(params.isTargetSelected)なら、切り取り・コピー・貼り付け・内容を消す・行の挿入と削除は範囲に、
//     外なら右クリックしたセル(行番号なら行)だけに効きます(選択は変えない)。メモ・絞り込み・並べ替えはいつもそのセル(列)。
//   - 出す / 押せない: 表として使えない項目は defaultItems に入れない(logic/contextMenuItems)。この対象・今の状態(読み込み中・
//     取り直し中)で使えない項目は押せない形にします。
//   - 行の番号: params の行は全ページの通し番号です。ここでは行モデル(今のページ)の番号へ戻して使います。
//   - 追加(1.19.0 / 複数の範囲): 範囲を足していて、どれかの範囲の中で開いたら、切り取り・コピー・貼り付け・内容を消すは
//     すべての範囲に(クリップボードの規則のまま)、行を削除は範囲の行の和に効き、行の挿入は押せない形です。外で開いたときは
//     今までどおりそのセルだけ(選択は変えない)。
import { gridActions, type GridUiAction } from '../model/gridActions';
import type {
  CellCoord,
  ColumnFilterUiType,
  ColumnFilterValue,
  GridColumn,
  GridContextMenuItem,
  GridContextMenuItemName,
  GridContextMenuParams,
  GridRowKey,
  GridSelection,
  RowModel,
} from '../model/gridTypes.unbound';
import type { SortDirection } from './columnCommands';
import {
  formatContextMenuShortcut,
  resolveDefaultContextMenuItems,
  type StandardContextMenuAvailability,
} from '../logic/contextMenuItems';
import {
  MAX_INSERT_ROWS,
  countDataRowsInRange,
  deleteRowsAt,
  insertRowsAt,
  resolveRowDeleteSources,
  resolveRowInsertPlan,
} from '../logic/rowInsertDelete';
import { buildFilterByValueDescriptor, truncateFilterByValueLabel } from '../logic/filterByValue';
import { formatCellText } from '../logic/cellText';
import { isSyntheticColumnKey, resolveFirstDataColIndex } from '../logic/detailRow';
import { formatLocaleText, type FeatureLocaleText } from '../logic/localeText';
import type { DEFAULT_STANDARD_CONTEXT_MENU_LOCALE_TEXT } from '../logic/localeTextFeatures';
import type { CellNoteTarget } from './cellNotesController';
import type { ClipboardScope } from '../controllers/clipboardController';
import type { CellSpanRect } from '../logic/cellSpans';
import { getCellValue } from '../utils/permissions';
import { findBodyCellElement } from '../utils/bodyCellElement';
import { showGridNotice } from '../controllers/gridNotice';
import type { ReadonlyElementRef } from '../controllers/popoverSupport';

export type StandardContextMenuTexts = FeatureLocaleText<typeof DEFAULT_STANDARD_CONTEXT_MENU_LOCALE_TEXT>;

// メモ(機能 cellNotes)の口。無ければメモの項目は出さない。
export type StandardContextMenuNotes = {
  resolveTarget: (cell: CellCoord) => CellNoteTarget | null;
  isWritable: () => boolean;
  open: (cell: CellCoord) => boolean;
  remove: (cell: CellCoord) => void;
};

export type StandardContextMenuArgs<T> = {
  availability: StandardContextMenuAvailability;
  // 書き換える項目を押せない間(読み込み中 `loading`・serverSide の取り直し中)。
  busy: boolean;
  texts: StandardContextMenuTexts;
  isMac: boolean;
  rowModel: RowModel<T>;
  orderedColumns: readonly GridColumn<T>[];
  // clientSide の元の行(行の挿入と削除で作り直す)。
  rows: readonly T[];
  // 足す行を作る(行の挿入。無ければ availability.insertRows は false)。
  createRow?: (() => T) | undefined;
  // 行の変更の書き込み口(シェルの履歴の包み。元に戻す 1 回・変更の追跡に入る)。
  onRowsChange?: ((next: T[]) => void) | undefined;
  // 行のキー(足した行へアクティブセルを移すのに使う)。
  getRowKey: (row: T, sourceIndex: number) => GridRowKey;
  // 足した行のセルを、行が変わった次の描画で選んで見える所へ(engine/gridApi の revealAfterRowsChange)。
  revealAfterRowsChange?: ((rowKey: GridRowKey, colIndex: number) => void) | undefined;
  dispatch: (action: GridUiAction) => void;
  // 結合のセル(このセルを含む結合。無ければ null)。
  getSpan?: ((row: number, col: number) => CellSpanRect | null) | undefined;
  // コピー / 切り取り / 貼り付け(clipboardController。範囲を渡す)。
  copy: (scope: ClipboardScope) => void;
  cut?: ((scope: ClipboardScope) => void) | undefined;
  pasteText?: ((text: string, scope: ClipboardScope) => boolean) | undefined;
  // クリップボードを読む(navigator.clipboard.readText。無い環境では undefined = 押すと読めなかったときと同じ案内)。
  readClipboardText?: (() => Promise<string>) | undefined;
  // クリップボードを読めなかった(無い・断られた・失敗した)とき。省くとセルの近くに数秒の案内を出します(gridRootRef の器へ)。
  //   どちらでも、先に対象(範囲の外ならそのセル)を選びます(案内の「Ctrl+V で貼り付けて」がそこへ貼るように)。
  onPasteFailed?: ((cell: CellCoord) => void) | undefined;
  // グリッドの器(.ssg-shell。貼り付けの案内を置く)。
  gridRootRef?: ReadonlyElementRef | undefined;
  // 内容を消す(cellCommands.clearSelectedCells。範囲を渡す)。
  clear?: ((scope: ClipboardScope) => void) | undefined;
  // そのセルを書き換えられるか(cellCommands.canWriteCell)。対象に書けるセルが 1 つも無ければ、切り取り・内容を消すを押せない形に
  //   (1.18.0 の点検 MN4-03。読み取り専用の列・ツリーデータの集計のセル)。省けば押せる形のまま。
  isCellWritable?: ((cell: CellCoord) => boolean) | undefined;
  // 今の並べ替え(同じ向きの並べ替えをもう一度押しても外さないため。1.18.0 の点検 MN1-04)。
  getSort?: (() => readonly { columnKey: string; direction: SortDirection }[]) | undefined;
  notes?: StandardContextMenuNotes | undefined;
  // この値で絞り込む: 列の種類('auto' は決めた種類。列フィルターが使えない列は null)と、適用(その列の記述子を置き換える)。
  resolveFilterType?: ((column: GridColumn<T>) => ColumnFilterUiType | null) | undefined;
  applyColumnFilter?: ((columnKey: string, descriptor: ColumnFilterValue) => void) | undefined;
  // 並べ替え(列メニューの「昇順 / 降順で並び替え」と同じ。ただし同じ向きで並んでいれば何もしない = getSort)。
  sortColumn?: ((columnKey: string, direction: SortDirection) => void) | undefined;
  // 区切り(複数選択の値の文字をつなぐ)。
  multiSelectSeparator?: string | undefined;
  // 開いているメニューの params(閉じていれば null)と、メニューを閉じる口。書き換える項目のあるメニューを開いている間に
  //   読み込み(busy)が始まったら閉じます(押せる形のまま押しても何もしなかった。1.18.0 の点検 MN4-04)。
  getOpenMenuParams?: (() => GridContextMenuParams<T> | null) | undefined;
  closeMenu?: (() => void) | undefined;
};

export type StandardContextMenu<T> = {
  update: (args: StandardContextMenuArgs<T>) => void;
  // この表とこの対象の既定の並び(params.defaultItems)。
  resolveDefaultItems: (targetType: 'cell' | 'rowHeader') => GridContextMenuItemName[];
  // 名前を項目へ広げます(selection / activeCell / extraSelections はグリッドの中の番号 = ページの中)。
  expand: (
    name: GridContextMenuItemName,
    params: GridContextMenuParams<T>,
    state: StandardContextMenuState,
  ) => GridContextMenuItem[];
};

export type StandardContextMenuState = {
  selection: GridSelection;
  activeCell: CellCoord | null;
  // 追加(1.19.0 / 複数の範囲): 足した範囲(最後の範囲 selection より前)。
  extraSelections?: readonly NonNullable<GridSelection>[] | undefined;
};

// 選んだ範囲の行(グリッドの中の番号)。列の選択は行を決めないので null(対象の行だけ)。
const selectionRows = (selection: GridSelection): [number, number] | null => {
  if (selection === null || selection.type === 'col') {
    return null;
  }
  if (selection.type === 'row') {
    return [Math.min(selection.startRow, selection.endRow), Math.max(selection.startRow, selection.endRow)];
  }
  const { start, end } = selection.range;
  return [Math.min(start.row, end.row), Math.max(start.row, end.row)];
};

type ResolvedTarget = {
  // 右クリックしたセル(結合なら左上。行番号なら行と最初のデータの列)。グリッドの中の番号。
  cell: CellCoord;
  rowHeader: boolean;
  // 切り取り・コピー・貼り付け・内容を消すの範囲。
  scope: ClipboardScope;
  // 行の挿入と削除の範囲(グリッドの中の番号)。
  rows: [number, number];
  // 選んだ範囲の中で開いた(範囲に効く)。外なら scope は対象だけで、選択は今のまま。
  inSelection: boolean;
  // 追加(1.19.0 / 複数の範囲): 足した範囲の中で開いたときの、行を削除の行(重ならない行の区間の和。上から)。
  //   このときは行の挿入を押せない形にします(行が 1 つの区間にならないため)。
  rowRuns?: [number, number][] | undefined;
};

// 追加(1.19.0 / 複数の範囲): 範囲の行の区間の和(上から。重なり・隣り合いはつなぐ)。列の範囲は対象の行だけ(1 つの範囲の
//   ときと同じ)。
const unionSelectionRows = (ranges: readonly NonNullable<GridSelection>[], targetRow: number): [number, number][] => {
  const spans = ranges
    .map((range) => selectionRows(range) ?? ([targetRow, targetRow] as [number, number]))
    .sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  for (const [start, end] of spans) {
    const last = out[out.length - 1];
    if (last !== undefined && start <= last[1] + 1) {
      last[1] = Math.max(last[1], end);
    } else {
      out.push([start, end]);
    }
  }
  return out;
};

// 切り取り・内容を消すを押せる形にするか決めるときに、書けるセルを探すセルの数の上限(超える範囲は押せる形)。
const WRITABLE_SCAN_LIMIT = 2000;

// 読み込み中に押せない項目(書き換える項目)。
const BUSY_SENSITIVE_ITEMS: ReadonlySet<GridContextMenuItemName> = /* @__PURE__ */ new Set<GridContextMenuItemName>([
  'cut',
  'paste',
  'clearContents',
  'insertRowAbove',
  'insertRowBelow',
  'deleteRows',
]);

export const createStandardContextMenu = <T,>(): StandardContextMenu<T> => {
  let args: StandardContextMenuArgs<T> | null = null;
  // 書き換える項目を広げたメニューの params(読み込みが始まったときに、そのメニューが開いていれば閉じる)。
  let busySensitiveParams: GridContextMenuParams<T> | null = null;

  const resolveTarget = (
    current: StandardContextMenuArgs<T>,
    params: GridContextMenuParams<T>,
    state: StandardContextMenuState,
  ): ResolvedTarget => {
    const offset = current.rowModel.pageStart ?? 0;
    const target = params.target;
    const row = target.rowIndex - offset;
    // 追加(1.19.0 / 複数の範囲): 範囲を足していて、どれかの範囲の中で開いたら、すべての範囲に効かせます。
    const extras = state.extraSelections;
    if (params.isTargetSelected && state.selection !== null && extras !== undefined && extras.length > 0) {
      const rowHeader = target.type === 'rowHeader';
      const raw = rowHeader ? { row, col: resolveFirstDataColIndex(current.orderedColumns) } : { row, col: target.colIndex };
      const span = rowHeader ? null : (current.getSpan?.(raw.row, raw.col) ?? null);
      const cell = span === null ? raw : { row: span.top, col: span.left };
      const rowRuns = unionSelectionRows([...extras, state.selection], row);
      return {
        cell,
        rowHeader,
        scope: { selection: state.selection, activeCell: state.activeCell ?? cell, extraSelections: extras },
        rows: [rowRuns[0]?.[0] ?? row, rowRuns[rowRuns.length - 1]?.[1] ?? row],
        inSelection: true,
        rowRuns,
      };
    }
    if (target.type === 'rowHeader') {
      const firstCol = resolveFirstDataColIndex(current.orderedColumns);
      const selected = params.isTargetSelected ? selectionRows(state.selection) : null;
      const [startRow, endRow] = selected ?? [row, row];
      const col = state.activeCell?.col ?? firstCol;
      return {
        cell: { row, col: firstCol },
        rowHeader: true,
        scope: { selection: { type: 'row', startRow, endRow }, activeCell: { row: startRow, col } },
        rows: [startRow, endRow],
        inSelection: selected !== null,
      };
    }
    const raw = { row, col: target.colIndex };
    const span = current.getSpan?.(raw.row, raw.col) ?? null;
    const cell = span === null ? raw : { row: span.top, col: span.left };
    if (params.isTargetSelected && state.selection !== null) {
      const rows = selectionRows(state.selection);
      return {
        cell,
        rowHeader: false,
        scope: { selection: state.selection, activeCell: state.activeCell ?? cell },
        rows: rows ?? (span === null ? [cell.row, cell.row] : [span.top, span.bottom]),
        inSelection: true,
      };
    }
    // 範囲の外: そのセル(結合なら結合の全体)だけ。
    const range =
      span === null
        ? { start: cell, end: cell }
        : { start: { row: span.top, col: span.left }, end: { row: span.bottom, col: span.right } };
    return {
      cell,
      rowHeader: false,
      scope: { selection: { type: 'cell', range }, activeCell: cell },
      rows: span === null ? [cell.row, cell.row] : [span.top, span.bottom],
      inSelection: false,
    };
  };

  const action = (item: {
    id: string;
    label: string;
    onSelect: () => void;
    disabled?: boolean;
    danger?: boolean;
    shortcut?: string | undefined;
  }): GridContextMenuItem => {
    const out: GridContextMenuItem = { kind: 'action', id: item.id, label: item.label, onSelect: item.onSelect };
    if (item.disabled) {
      out.disabled = true;
    }
    if (item.danger) {
      out.danger = true;
    }
    if (item.shortcut !== undefined) {
      out.shortcut = item.shortcut;
    }
    return out;
  };

  // 対象に書けるセルがあるか(大きな範囲は見積もらずに「ある」とする。数えるのは WRITABLE_SCAN_LIMIT セルまで)。
  // 変更(1.19.0 / 複数の範囲): 足した範囲があれば、どれかの範囲に書けるセルがあるか。
  const hasWritableCell = (current: StandardContextMenuArgs<T>, scope: ClipboardScope): boolean => {
    const extras = scope.extraSelections;
    if (extras !== undefined && extras.length > 0) {
      return [...extras, scope.selection].some((selection) =>
        hasWritableCellIn(current, { selection, activeCell: scope.activeCell }),
      );
    }
    return hasWritableCellIn(current, scope);
  };

  const hasWritableCellIn = (current: StandardContextMenuArgs<T>, scope: ClipboardScope): boolean => {
    const isWritable = current.isCellWritable;
    if (!isWritable) {
      return true;
    }
    const { selection, activeCell } = scope;
    const colCount = current.orderedColumns.length;
    const rowCount = current.rowModel.getRowCount();
    const [top, bottom, left, right] =
      selection === null
        ? [activeCell.row, activeCell.row, activeCell.col, activeCell.col]
        : selection.type === 'row'
          ? [Math.min(selection.startRow, selection.endRow), Math.max(selection.startRow, selection.endRow), 0, colCount - 1]
          : selection.type === 'col'
            ? [0, rowCount - 1, Math.min(selection.startCol, selection.endCol), Math.max(selection.startCol, selection.endCol)]
            : [
                Math.min(selection.range.start.row, selection.range.end.row),
                Math.max(selection.range.start.row, selection.range.end.row),
                Math.min(selection.range.start.col, selection.range.end.col),
                Math.max(selection.range.start.col, selection.range.end.col),
              ];
    if ((bottom - top + 1) * (right - left + 1) > WRITABLE_SCAN_LIMIT) {
      return true;
    }
    for (let row = top; row <= bottom; row += 1) {
      for (let col = left; col <= right; col += 1) {
        if (isWritable({ row, col })) {
          return true;
        }
      }
    }
    return false;
  };

  const selectSingleCell = (current: StandardContextMenuArgs<T>, cell: CellCoord) => {
    current.dispatch(gridActions.startSelection(cell));
    current.dispatch(gridActions.endSelection());
  };

  // 対象を選ぶ(範囲の外で開いたときだけ。中なら選択はもう対象)。貼り付けを読めなかったときに、案内のキーがそこへ貼るように。
  const selectTarget = (current: StandardContextMenuArgs<T>, target: ResolvedTarget) => {
    if (target.inSelection) {
      return;
    }
    const { selection, activeCell } = target.scope;
    if (selection !== null && selection.type === 'row') {
      current.dispatch(gridActions.startRowSelection(selection.startRow, activeCell.col));
      current.dispatch(gridActions.updateRowSelection(selection.endRow));
      current.dispatch(gridActions.endSelection());
      return;
    }
    if (selection !== null && selection.type === 'cell') {
      current.dispatch(gridActions.startSelection(selection.range.start));
      current.dispatch(gridActions.updateSelection(selection.range.end));
      current.dispatch(gridActions.endSelection());
      return;
    }
    selectSingleCell(current, activeCell);
  };

  const expandInsert = (
    current: StandardContextMenuArgs<T>,
    target: ResolvedTarget,
    direction: 'above' | 'below',
  ): GridContextMenuItem[] => {
    const { texts, rowModel } = current;
    const count = countDataRowsInRange(rowModel, target.rows[0], target.rows[1]);
    const label =
      count <= 1
        ? direction === 'above'
          ? texts.contextMenuInsertRowAbove
          : texts.contextMenuInsertRowBelow
        : formatLocaleText(direction === 'above' ? texts.contextMenuInsertRowsAbove : texts.contextMenuInsertRowsBelow, {
            count,
          });
    // 追加(1.19.0 / 複数の範囲): 足した範囲の中で開いたときは押せない形(行が 1 つの区間にならない)。
    const disabled =
      target.rowRuns !== undefined ||
      current.busy ||
      count === 0 ||
      count > MAX_INSERT_ROWS ||
      !current.createRow ||
      !current.onRowsChange;
    return [
      action({
        id: direction === 'above' ? 'ssg-insert-row-above' : 'ssg-insert-row-below',
        label,
        disabled,
        onSelect: () => {
          const latest = args;
          if (latest === null || latest.busy || !latest.createRow || !latest.onRowsChange || target.rowRuns !== undefined) {
            return;
          }
          const plan = resolveRowInsertPlan(latest.rowModel, latest.rows.length, target.rows[0], target.rows[1], direction);
          if (plan === null || plan.count > MAX_INSERT_ROWS) {
            return;
          }
          const createRow = latest.createRow;
          const newRows = Array.from({ length: plan.count }, () => createRow());
          const first = newRows[0];
          latest.onRowsChange(insertRowsAt(latest.rows, plan.position, newRows));
          // 足した最初の行の同じ列へ(行番号なら今のアクティブセルの列)。絞り込みで見えない行になったら動かない。
          if (first !== undefined) {
            latest.revealAfterRowsChange?.(latest.getRowKey(first, plan.position), target.scope.activeCell.col);
          }
        },
      }),
    ];
  };

  const expandDelete = (current: StandardContextMenuArgs<T>, target: ResolvedTarget): GridContextMenuItem[] => {
    const { texts, rowModel } = current;
    // 変更(1.19.0 / 複数の範囲): 足した範囲の中で開いたら、範囲の行の和。
    const runs = target.rowRuns ?? [target.rows];
    let count = 0;
    for (const [start, end] of runs) {
      count += countDataRowsInRange(rowModel, start, end);
    }
    return [
      action({
        id: 'ssg-delete-rows',
        label: count <= 1 ? texts.contextMenuDeleteRow : formatLocaleText(texts.contextMenuDeleteRows, { count }),
        danger: true,
        disabled: current.busy || count === 0 || !current.onRowsChange,
        onSelect: () => {
          const latest = args;
          if (latest === null || latest.busy || !latest.onRowsChange) {
            return;
          }
          const sources = runs.flatMap(([start, end]) => resolveRowDeleteSources(latest.rowModel, start, end));
          if (sources.length === 0) {
            return;
          }
          latest.onRowsChange(deleteRowsAt(latest.rows, sources));
          // 同じ表示の位置のセル 1 つ(行が減って範囲の外なら、行の数が変わったときに最後の行へ寄る)。
          selectSingleCell(latest, { row: target.rows[0], col: target.scope.activeCell.col });
        },
      }),
    ];
  };

  const expandNote = (current: StandardContextMenuArgs<T>, target: ResolvedTarget): GridContextMenuItem[] => {
    const notes = current.notes;
    if (!notes || target.rowHeader) {
      return [];
    }
    const { texts } = current;
    const noteTarget = notes.resolveTarget(target.cell);
    const writable = notes.isWritable();
    const shortcut = formatContextMenuShortcut('note', current.isMac);
    const open = () => {
      args?.notes?.open(target.cell);
    };
    if (noteTarget === null) {
      return [
        action({
          id: 'ssg-note',
          label: writable ? texts.contextMenuAddNote : texts.contextMenuViewNote,
          disabled: true,
          onSelect: open,
        }),
      ];
    }
    const note = noteTarget.note;
    if (note === undefined) {
      return writable
        ? [action({ id: 'ssg-note', label: texts.contextMenuAddNote, shortcut, onSelect: open })]
        : [action({ id: 'ssg-note', label: texts.contextMenuViewNote, disabled: true, onSelect: open })];
    }
    if (!writable || note.readOnly === true) {
      return [action({ id: 'ssg-note', label: texts.contextMenuViewNote, shortcut, onSelect: open })];
    }
    return [
      action({ id: 'ssg-note', label: texts.contextMenuEditNote, shortcut, onSelect: open }),
      action({
        id: 'ssg-note-delete',
        label: texts.contextMenuDeleteNote,
        onSelect: () => {
          args?.notes?.remove(target.cell);
        },
      }),
    ];
  };

  const expandFilterByValue = (current: StandardContextMenuArgs<T>, target: ResolvedTarget): GridContextMenuItem[] => {
    if (target.rowHeader) {
      return [];
    }
    const { texts, rowModel, orderedColumns } = current;
    const column = orderedColumns[target.cell.col];
    const row = rowModel.getRow(target.cell.row);
    // ツリーデータの集計のセルは、画面の値(集計)が行の値ではないので押せない形(名前は画面の値。1.18.0 の点検 MN3-01)。
    const aggregates = column ? current.rowModel.getTreeRow?.(target.cell.row)?.aggregates : undefined;
    const isAggregate = aggregates !== undefined && column !== undefined && column.key in aggregates;
    const filterType =
      column && !isSyntheticColumnKey(column.key) && !isAggregate ? (current.resolveFilterType?.(column) ?? null) : null;
    const value = isAggregate ? aggregates[column.key] : column && row != null ? getCellValue(row, column) : undefined;
    const built = filterType === null ? null : buildFilterByValueDescriptor(filterType, value, texts);
    const blank = built?.blank ?? (value == null || value === '' || (Array.isArray(value) && value.length === 0));
    const display =
      column && row != null ? truncateFilterByValueLabel(formatCellText(column, value, row, current.multiSelectSeparator)) : '';
    const label =
      blank || display === ''
        ? texts.contextMenuFilterByBlank
        : formatLocaleText(texts.contextMenuFilterByValue, { value: display });
    return [
      action({
        id: 'ssg-filter-by-value',
        label,
        disabled: built === null || !current.applyColumnFilter,
        onSelect: () => {
          if (built !== null && column) {
            args?.applyColumnFilter?.(column.key, built.descriptor);
          }
        },
      }),
    ];
  };

  const expandSort = (
    current: StandardContextMenuArgs<T>,
    target: ResolvedTarget,
    direction: SortDirection,
  ): GridContextMenuItem[] => {
    if (target.rowHeader) {
      return [];
    }
    const column = current.orderedColumns[target.cell.col];
    const sortable = column !== undefined && !isSyntheticColumnKey(column.key) && current.sortColumn !== undefined;
    return [
      action({
        id: direction === 'asc' ? 'ssg-sort-ascending' : 'ssg-sort-descending',
        label: direction === 'asc' ? current.texts.contextMenuSortAscending : current.texts.contextMenuSortDescending,
        disabled: !sortable,
        onSelect: () => {
          const latest = args;
          if (!column || latest === null) {
            return;
          }
          // 同じ向きで並んでいれば何もしない(列メニューと違って今の向きの印が無いので、外すと意図と逆になる)。
          const sort = latest.getSort?.() ?? [];
          if (sort.length === 1 && sort[0]?.columnKey === column.key && sort[0].direction === direction) {
            return;
          }
          latest.sortColumn?.(column.key, direction);
        },
      }),
    ];
  };

  const expand: StandardContextMenu<T>['expand'] = (name, params, state) => {
    const current = args;
    if (current === null) {
      return [];
    }
    const { texts, availability, isMac } = current;
    const target = resolveTarget(current, params, state);
    if (BUSY_SENSITIVE_ITEMS.has(name)) {
      busySensitiveParams = params;
    }
    switch (name) {
      case 'separator':
        return [{ kind: 'separator' }];
      case 'copy':
        return [
          action({
            id: 'ssg-copy',
            label: texts.contextMenuCopy,
            shortcut: formatContextMenuShortcut('copy', isMac),
            onSelect: () => {
              args?.copy(target.scope);
            },
          }),
        ];
      case 'cut':
        if (!availability.write) {
          return [];
        }
        return [
          action({
            id: 'ssg-cut',
            label: texts.contextMenuCut,
            shortcut: formatContextMenuShortcut('cut', isMac),
            disabled: current.busy || !current.cut || !hasWritableCell(current, target.scope),
            onSelect: () => {
              if (args !== null && !args.busy) {
                args.cut?.(target.scope);
              }
            },
          }),
        ];
      case 'paste': {
        if (!availability.write) {
          return [];
        }
        const key = formatContextMenuShortcut('paste', isMac);
        // 読めなかった(クリップボードが無い・ブラウザに断られた)とき: 対象を選んでから案内(キーの貼り付けはアクティブセルへ入るため)。
        const failPaste = () => {
          const failed = args;
          if (failed === null || failed.busy) {
            return;
          }
          selectTarget(failed, target);
          const cell = target.scope.activeCell;
          if (failed.onPasteFailed) {
            failed.onPasteFailed(cell);
            return;
          }
          const root = failed.gridRootRef?.current ?? null;
          if (root === null) {
            return;
          }
          const rowKey = failed.rowModel.getRowKey(cell.row);
          const column = failed.orderedColumns[cell.col];
          const anchor =
            rowKey !== undefined && rowKey !== null && column ? findBodyCellElement(root, rowKey, column.key) : null;
          showGridNotice(root, anchor, formatLocaleText(failed.texts.contextMenuPasteFailed, { key }));
        };
        return [
          action({
            id: 'ssg-paste',
            label: texts.contextMenuPaste,
            shortcut: key,
            disabled: current.busy || current.pasteText === undefined,
            onSelect: () => {
              const latest = args;
              if (latest === null || latest.busy) {
                return;
              }
              const read = latest.readClipboardText;
              if (!read) {
                failPaste();
                return;
              }
              read().then(
                (text) => {
                  args?.pasteText?.(text, target.scope);
                },
                failPaste,
              );
            },
          }),
        ];
      }
      case 'clearContents':
        if (!availability.write) {
          return [];
        }
        return [
          action({
            id: 'ssg-clear-contents',
            label: texts.contextMenuClearContents,
            shortcut: formatContextMenuShortcut('clear', isMac),
            disabled: current.busy || !current.clear || !hasWritableCell(current, target.scope),
            onSelect: () => {
              if (args !== null && !args.busy) {
                args.clear?.(target.scope);
              }
            },
          }),
        ];
      case 'insertRowAbove':
      case 'insertRowBelow':
        return availability.insertRows ? expandInsert(current, target, name === 'insertRowAbove' ? 'above' : 'below') : [];
      case 'deleteRows':
        return availability.deleteRows ? expandDelete(current, target) : [];
      case 'note':
        return availability.note ? expandNote(current, target) : [];
      case 'filterByValue':
        return availability.filterByValue ? expandFilterByValue(current, target) : [];
      case 'sortAscending':
      case 'sortDescending':
        return availability.sort ? expandSort(current, target, name === 'sortAscending' ? 'asc' : 'desc') : [];
      case 'revertChanges':
        return availability.revert ? (params.revertItems ?? []) : [];
      default:
        return [];
    }
  };

  return {
    update: (next) => {
      const wasBusy = args?.busy ?? false;
      args = next;
      if (wasBusy || !next.busy || busySensitiveParams === null) {
        return;
      }
      const opened = busySensitiveParams;
      busySensitiveParams = null;
      if (next.getOpenMenuParams?.() === opened) {
        // 描く途中(Solid 版)や effect の中で閉じないよう、次のマイクロタスクで。
        queueMicrotask(() => {
          if (args?.getOpenMenuParams?.() === opened) {
            args.closeMenu?.();
          }
        });
      }
    },
    resolveDefaultItems: (targetType) =>
      args === null ? [] : resolveDefaultContextMenuItems(targetType, args.availability),
    expand,
  };
};

// 表として使える標準の項目(シェルが props と機能から決める)。
export const resolveStandardContextMenuAvailability = (input: {
  readOnly: boolean;
  isServerSide: boolean;
  // clientSide の onRowsChange か、serverSide の書き込み口(dataSource.updateRows)がある。
  canWriteCells: boolean;
  hasRowsChange: boolean;
  hasCreateRow: boolean;
  grouping: boolean;
  treeData: boolean;
  notes: boolean;
  columnFilter: boolean;
  sorting: boolean;
  changeTracking: boolean;
}): StandardContextMenuAvailability => {
  const clientRows = !input.isServerSide && input.hasRowsChange && !input.readOnly && !input.treeData;
  return {
    write: !input.readOnly && input.canWriteCells,
    insertRows: clientRows && input.hasCreateRow && !input.grouping,
    deleteRows: clientRows,
    note: input.notes,
    filterByValue: input.columnFilter,
    sort: input.sorting,
    revert: input.changeTracking && !input.readOnly,
  };
};