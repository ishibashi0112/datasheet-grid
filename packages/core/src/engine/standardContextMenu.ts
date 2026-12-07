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
  // クリップボードを読む(navigator.clipboard.readText。無い環境では undefined = 貼り付けを押せない)。
  readClipboardText?: (() => Promise<string>) | undefined;
  // クリップボードを読めなかった(断られた・失敗した)とき。省くとセルの近くに数秒の案内を出します(gridRootRef の器へ)。
  onPasteFailed?: ((cell: CellCoord) => void) | undefined;
  // グリッドの器(.ssg-shell。貼り付けの案内を置く)。
  gridRootRef?: ReadonlyElementRef | undefined;
  // 内容を消す(cellCommands.clearSelectedCells。範囲を渡す)。
  clear?: ((scope: ClipboardScope) => void) | undefined;
  notes?: StandardContextMenuNotes | undefined;
  // この値で絞り込む: 列の種類('auto' は決めた種類。列フィルターが使えない列は null)と、適用(その列の記述子を置き換える)。
  resolveFilterType?: ((column: GridColumn<T>) => ColumnFilterUiType | null) | undefined;
  applyColumnFilter?: ((columnKey: string, descriptor: ColumnFilterValue) => void) | undefined;
  // 並べ替え(列メニューの「昇順 / 降順で並び替え」と同じ。同じ向きをもう一度で外す)。
  sortColumn?: ((columnKey: string, direction: SortDirection) => void) | undefined;
  // 区切り(複数選択の値の文字をつなぐ)。
  multiSelectSeparator?: string | undefined;
};

export type StandardContextMenu<T> = {
  update: (args: StandardContextMenuArgs<T>) => void;
  // この表とこの対象の既定の並び(params.defaultItems)。
  resolveDefaultItems: (targetType: 'cell' | 'rowHeader') => GridContextMenuItemName[];
  // 名前を項目へ広げます(selection / activeCell はグリッドの中の番号 = ページの中)。
  expand: (
    name: GridContextMenuItemName,
    params: GridContextMenuParams<T>,
    state: { selection: GridSelection; activeCell: CellCoord | null },
  ) => GridContextMenuItem[];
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
};

export const createStandardContextMenu = <T,>(): StandardContextMenu<T> => {
  let args: StandardContextMenuArgs<T> | null = null;

  const resolveTarget = (
    current: StandardContextMenuArgs<T>,
    params: GridContextMenuParams<T>,
    state: { selection: GridSelection; activeCell: CellCoord | null },
  ): ResolvedTarget => {
    const offset = current.rowModel.pageStart ?? 0;
    const target = params.target;
    const row = target.rowIndex - offset;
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

  const selectSingleCell = (current: StandardContextMenuArgs<T>, cell: CellCoord) => {
    current.dispatch(gridActions.startSelection(cell));
    current.dispatch(gridActions.endSelection());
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
    const disabled =
      current.busy || count === 0 || count > MAX_INSERT_ROWS || !current.createRow || !current.onRowsChange;
    return [
      action({
        id: direction === 'above' ? 'ssg-insert-row-above' : 'ssg-insert-row-below',
        label,
        disabled,
        onSelect: () => {
          const latest = args;
          if (latest === null || latest.busy || !latest.createRow || !latest.onRowsChange) {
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
    const count = countDataRowsInRange(rowModel, target.rows[0], target.rows[1]);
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
          const sources = resolveRowDeleteSources(latest.rowModel, target.rows[0], target.rows[1]);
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
    const filterType = column && !isSyntheticColumnKey(column.key) ? (current.resolveFilterType?.(column) ?? null) : null;
    const value = column && row != null ? getCellValue(row, column) : undefined;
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
          if (column) {
            args?.sortColumn?.(column.key, direction);
          }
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
            disabled: current.busy || !current.cut,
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
        const readable = current.readClipboardText !== undefined && current.pasteText !== undefined;
        const key = formatContextMenuShortcut('paste', isMac);
        return [
          action({
            id: 'ssg-paste',
            label: texts.contextMenuPaste,
            shortcut: readable ? key : formatLocaleText(texts.contextMenuPasteUnavailable, { key }),
            disabled: current.busy || !readable,
            onSelect: () => {
              const latest = args;
              const read = latest?.readClipboardText;
              if (latest === null || latest.busy || !read) {
                return;
              }
              read().then(
                (text) => {
                  args?.pasteText?.(text, target.scope);
                },
                () => {
                  const failed = args;
                  if (failed === null) {
                    return;
                  }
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
                },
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
            disabled: current.busy || !current.clear,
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
      args = next;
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