// 追加(1.10.0 / Excel のキー): 切り取り以外の Excel のキー 6 つのコマンドです(機能の部品。/lite の excelShortcutsFeature)。
//   - Ctrl / ⌘ + D(下へコピー): 1 行だけ選んでいれば上の行の値、何行か選んでいれば一番上の行の値を下の行へ入れる(同じ列なので
//     値をそのまま)。
//   - Ctrl / ⌘ + R(右へコピー): 1 列だけ選んでいれば左の列の値、何列か選んでいれば一番左の列の値を右の列へ入れる(列の種類が
//     違うことがあるので、貼り付けと同じく文字にしてから入れる列のパーサで読む)。
//   - Ctrl / ⌘ + Enter(一括入力): 編集中に押すと、打った値を選択範囲の全部のセルへ入れる(エディタが呼ぶ commitToSelection)。
//     確定の後は動かず、選択も残す。範囲が 1 セルならふつうの確定(動かない)。
//   - Ctrl / ⌘ + ;(今日の日付): アクティブセルへ端末の今日を 'YYYY-MM-DD' の文字で、貼り付けと同じ道で書く(number /
//     checkbox / select の列には入れない)。
//   - Shift + Space(行を選ぶ)/ Ctrl + Space(列を選ぶ。⌘ では受けない = Spotlight): 選択範囲の行 / 列の全体を選ぶ。
//     アクティブセルはそのまま。
//   書き込みは貼り付けとフィルハンドルと同じ決まりです: 編集できないセル(readOnly / 列の editable / canEditCell)、ラベル行・
//   グループ行・合成列・まだ読み込んでいない行は飛ばし、validate の 'reject' で通らない値は書かず、値が変わらないセルは書かない。
//   clientSide は 1 回の handleRowsChange(元に戻すは 1 回)、serverSide は書き戻し(applyServerSideCellEdits)。
//   キーはグリッド本体にフォーカスがあるときだけ受けます(keyboardController が編集中・入力部品の中では呼ばない)。効くキーは
//   押すとブラウザの既定の動き(Ctrl+D のブックマーク・Ctrl+R の再読み込み)を止めます。
import { gridActions, type GridUiAction } from '../model/gridActions';
import type {
  CellCoord,
  EditorCommitResult,
  GridColumn,
  GridUiState,
  RowModel,
  SpreadsheetGridProps,
} from '../model/gridTypes.unbound';
import { getSelectionRanges, normalizeCellRange } from '../model/gridSelectors';
import type { ServerSideCellEditInput } from '../logic/serverSideEdits';
import { isSyntheticColumnKey } from '../logic/detailRow';
import { isUnchangedEditorCommit, parseCommittedValue, resolveCellParser } from '../logic/editorValues';
import { formatCellClipboardText } from '../logic/selectLabels';
import { resolveClearTarget } from '../logic/clearCells';
import { decideCellWrite, type ValidationLocaleText } from '../logic/validation';
import type { ResolvedExcelShortcuts } from '../logic/excelShortcuts';
import {
  createCellWriteDraft,
  getCellValue,
  isColumnEditable,
  isViewCellEditable,
  setCellValue,
  writeCellValue,
  type CellWriteDraft,
} from '../utils/permissions';
import { readLiveUiState } from '../controllers/liveUiState';
import { resolveEditRow } from '../logic/newRow';
import { hasRowEditor, resolveColumnEditor } from '../logic/columnEditor';
import { copyCellValue, isEditorKindChange, transferCellValue } from '../logic/cellValueTransfer';
import type { GridKeyboardEventLike } from '../controllers/keyboardController';

export type ExcelShortcutCommandsArgs<T> = {
  rows: T[];
  rowModel: RowModel<T>;
  // 論理 index の空間の列(ペイン順。セル座標の col と同じ並び)。
  orderedColumns: GridColumn<T>[];
  uiState: GridUiState;
  getUiState?: (() => GridUiState) | undefined;
  readOnly: boolean;
  canEditCell: SpreadsheetGridProps<T>['canEditCell'];
  // clientSide の書き込み口(履歴のラッパ)。未指定なら書きません。
  handleRowsChange: ((nextRows: T[]) => void) | undefined;
  // serverSide の書き込み口(dataSource.updateRows があるときだけ)。指定時は handleRowsChange より先に使います。
  applyServerSideCellEdits: ((edits: ServerSideCellEditInput<T>[]) => number) | undefined;
  dispatch: (action: GridUiAction) => void;
  shortcuts: ResolvedExcelShortcuts;
  localeTexts?: ValidationLocaleText | undefined;
  // 一括入力の範囲が 1 セルのときのふつうの確定(core editController の commitEdit。方向なし = 動かない)。
  commitEdit: (committedValue: unknown) => EditorCommitResult;
  // 一括入力で書いた後に編集を終えます(書かずに閉じる = core editController の cancelEdit。選択は残る)。
  endEdit: () => void;
  // 今日(テストで差し替える。省略は端末の今)。
  now?: (() => Date) | undefined;
};

export type ExcelShortcutCommands<T> = {
  update: (args: ExcelShortcutCommandsArgs<T>) => void;
  // グリッド本体のキー(編集していないとき)。キーを使ったら true(呼び出し側は既定の動きを止めて終える)。
  handleKeyDown: (event: GridKeyboardEventLike) => boolean;
  // 編集中の Ctrl / ⌘ + Enter(エディタが呼ぶ)。一括入力が効かない表では呼ばれません。
  commitToSelection: (committedValue: unknown) => EditorCommitResult;
};

type ShortcutCellWrite<T> = { viewIndex: number; colIndex: number; column: GridColumn<T>; value: unknown };

// 変更(1.11.0 の実アプリの点検 ED3-03): 空の配列(何も選んでいない複数選択)も空です(空のセルの Delete で毎回書いていた)。
const isEmptyCellValue = (value: unknown): boolean =>
  value == null || value === '' || (Array.isArray(value) && value.length === 0);

// 端末の日付の 'YYYY-MM-DD'。
const formatLocalDate = (date: Date): string => {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

// 子を持つ行(ツリーデータ)の集計のセル(画面の値は集計値で、行の値ではない)。
const isAggregateCell = <T,>(rowModel: RowModel<T>, viewIndex: number, column: GridColumn<T>): boolean => {
  const aggregates = rowModel.getTreeRow?.(viewIndex)?.aggregates;
  return aggregates !== undefined && column.key in aggregates;
};

// データの行か(ラベル行・グループ行・まだ読み込んでいない行・入力行ではない)。
const isDataRow = <T,>(rowModel: RowModel<T>, viewIndex: number): boolean =>
  rowModel.getRow(viewIndex) != null &&
  rowModel.getLabelRow?.(viewIndex) === undefined &&
  rowModel.getGroupRow?.(viewIndex) === undefined;

export const createExcelShortcutCommands = <T>(): ExcelShortcutCommands<T> => {
  let args: ExcelShortcutCommandsArgs<T> | null = null;

  const update = (next: ExcelShortcutCommandsArgs<T>) => {
    args = next;
  };

  const canWrite = (current: ExcelShortcutCommandsArgs<T>, viewIndex: number, colIndex: number, row: T, column: GridColumn<T>) =>
    !isAggregateCell(current.rowModel, viewIndex, column) &&
    isViewCellEditable(
      { readOnly: current.readOnly, canEditCell: current.canEditCell },
      current.rowModel,
      viewIndex,
      colIndex,
      row,
      column,
    );

  // 書けるセルだけを 1 回で書きます(書いたセルが無ければ何もしない = 履歴にも積まない)。
  const writeCells = (current: ExcelShortcutCommandsArgs<T>, writes: readonly ShortcutCellWrite<T>[]): number => {
    const { rowModel, rows, handleRowsChange, applyServerSideCellEdits } = current;
    const edits: ShortcutCellWrite<T>[] = [];
    for (const write of writes) {
      const row = rowModel.getRow(write.viewIndex) as T | undefined;
      if (row == null || !canWrite(current, write.viewIndex, write.colIndex, row, write.column)) {
        continue;
      }
      const currentValue = getCellValue(row, write.column);
      if (Object.is(currentValue, write.value) || (isEmptyCellValue(currentValue) && isEmptyCellValue(write.value))) {
        continue;
      }
      if (decideCellWrite(write.column, row, write.value, current.localeTexts).action === 'reject') {
        continue;
      }
      edits.push(write);
    }
    if (edits.length === 0) {
      return 0;
    }
    if (applyServerSideCellEdits) {
      applyServerSideCellEdits(edits.map(({ viewIndex, column, value }) => ({ viewIndex, column, value })));
      return edits.length;
    }
    if (!handleRowsChange) {
      return 0;
    }
    const nextRows = [...rows];
    // 行を写すのは 1 回だけ(フィルハンドル・貼り付けと同じ)。
    const drafts = new Map<number, CellWriteDraft<T>>();
    for (const { viewIndex, column, value } of edits) {
      const sourceIndex = rowModel.getSourceIndex(viewIndex);
      if (sourceIndex === undefined) {
        continue;
      }
      let draft = drafts.get(sourceIndex);
      if (draft === undefined) {
        const currentRow = nextRows[sourceIndex];
        if (currentRow === undefined) {
          continue;
        }
        draft = createCellWriteDraft(currentRow);
        drafts.set(sourceIndex, draft);
      }
      writeCellValue(draft, column, value);
    }
    if (drafts.size === 0) {
      return 0;
    }
    for (const [sourceIndex, draft] of drafts) {
      nextRows[sourceIndex] = draft.row;
    }
    handleRowsChange(nextRows);
    return edits.length;
  };

  // 選択範囲(無ければアクティブセル)。表の大きさへ収めます。
  const resolveRegion = (current: ExcelShortcutCommandsArgs<T>, uiState: GridUiState) =>
    resolveClearTarget(
      uiState.selection,
      uiState.activeCell,
      current.rowModel.getRowCount(),
      current.orderedColumns.length,
    );

  // 追加(1.10.0 の別視点のレビュー RA-11): serverSide で範囲にまだ読み込んでいない行があるか(列ごとの選択など)。そのときは
  //   書きません(読み込んだ行にだけ黙って書いていた。貼り付けの QG-2 と同じ考え)。
  const hasUnloadedRows = (current: ExcelShortcutCommandsArgs<T>, startRow: number, endRow: number): boolean => {
    if (!current.applyServerSideCellEdits) {
      return false;
    }
    const { rowModel } = current;
    for (let viewIndex = startRow; viewIndex <= endRow; viewIndex += 1) {
      if (
        rowModel.getRow(viewIndex) == null &&
        rowModel.getLabelRow?.(viewIndex) === undefined &&
        rowModel.getGroupRow?.(viewIndex) === undefined &&
        viewIndex !== rowModel.newRow?.index
      ) {
        return true;
      }
    }
    return false;
  };

  const dataRowsIn = (rowModel: RowModel<T>, startRow: number, endRow: number): number[] => {
    const result: number[] = [];
    for (let viewIndex = startRow; viewIndex <= endRow; viewIndex += 1) {
      if (isDataRow(rowModel, viewIndex)) {
        result.push(viewIndex);
      }
    }
    return result;
  };

  const dataColumnsIn = (columns: GridColumn<T>[], startCol: number, endCol: number): number[] => {
    const result: number[] = [];
    for (let colIndex = startCol; colIndex <= endCol; colIndex += 1) {
      const column = columns[colIndex];
      if (column !== undefined && !isSyntheticColumnKey(column.key)) {
        result.push(colIndex);
      }
    }
    return result;
  };

  // 追加(1.10.0 / 入力行): アクティブセルが入力行にあれば、その入力行(無ければ undefined)。
  const entryAt = (current: ExcelShortcutCommandsArgs<T>, activeCell: CellCoord | null) => {
    const entry = current.rowModel.newRow;
    return activeCell !== null && entry !== undefined && entry.index === activeCell.row ? entry : undefined;
  };

  // 追加(1.10.0 / 入力行): 入力行の 1 セルへ書きます(下書きへ。打って確定したのと同じ = 行になるのは行を出たとき)。
  //   value は行を受けて値を返す関数(下書きの行ができてから読むため)。
  const writeEntryCell = (
    current: ExcelShortcutCommandsArgs<T>,
    cell: CellCoord,
    column: GridColumn<T>,
    resolveValue: (draft: T) => unknown,
  ) => {
    const entry = current.rowModel.newRow;
    if (entry === undefined || isSyntheticColumnKey(column.key)) {
      return;
    }
    const draft = resolveEditRow(current.rowModel, cell.row, isColumnEditable(current.readOnly, column));
    if (draft === undefined || !canWrite(current, cell.row, cell.col, draft, column)) {
      return;
    }
    const value = resolveValue(draft);
    const currentValue = getCellValue(draft, column);
    if (
      Object.is(currentValue, value) ||
      (isEmptyCellValue(currentValue) && isEmptyCellValue(value)) ||
      decideCellWrite(column, draft, value, current.localeTexts).action === 'reject'
    ) {
      return;
    }
    entry.writeRow(setCellValue(draft, column, value));
  };

  const fillDown = (current: ExcelShortcutCommandsArgs<T>) => {
    const { rowModel, orderedColumns } = current;
    // 追加(1.10.0 の実アプリの点検 E4-05): 入力行では、上のデータ行の値を下書きへ(Excel の表の最後の行と同じ)。
    const liveActive = readLiveUiState(current).activeCell;
    if (entryAt(current, liveActive) !== undefined && liveActive !== null) {
      const column = orderedColumns[liveActive.col];
      let sourceRow = -1;
      for (let viewIndex = liveActive.row - 1; viewIndex >= 0; viewIndex -= 1) {
        if (isDataRow(rowModel, viewIndex)) {
          sourceRow = viewIndex;
          break;
        }
      }
      const source = sourceRow < 0 ? undefined : (rowModel.getRow(sourceRow) as T | undefined);
      if (column !== undefined && source != null && !isAggregateCell(rowModel, sourceRow, column)) {
        writeEntryCell(current, liveActive, column, (draft) =>
          transferCellValue(
            getCellValue(source, column),
            { column, row: source },
            { column, row: draft },
            current.localeTexts?.multiSelectSeparator,
          ),
        );
      }
      return;
    }
    const region = resolveRegion(current, readLiveUiState(current));
    if (region === null || hasUnloadedRows(current, region.startRow, region.endRow)) {
      return;
    }
    const regionRows = dataRowsIn(rowModel, region.startRow, region.endRow);
    if (regionRows.length === 0) {
      return;
    }
    let sourceRow: number;
    let targetRows: number[];
    if (regionRows.length === 1) {
      // 1 行だけ: 上のデータ行(ラベル行・グループ行・まだ読み込んでいない行は飛ばす)。
      sourceRow = -1;
      for (let viewIndex = region.startRow - 1; viewIndex >= 0; viewIndex -= 1) {
        if (isDataRow(rowModel, viewIndex)) {
          sourceRow = viewIndex;
          break;
        }
      }
      targetRows = regionRows;
    } else {
      sourceRow = regionRows[0];
      targetRows = regionRows.slice(1);
    }
    const source = sourceRow < 0 ? undefined : (rowModel.getRow(sourceRow) as T | undefined);
    if (source == null) {
      return;
    }
    const writes: ShortcutCellWrite<T>[] = [];
    for (const colIndex of dataColumnsIn(orderedColumns, region.startCol, region.endCol)) {
      const column = orderedColumns[colIndex];
      if (isAggregateCell(rowModel, sourceRow, column)) {
        continue;
      }
      const value = getCellValue(source, column);
      for (const viewIndex of targetRows) {
        // 変更(1.11.0 の実アプリの点検 ED4-01): editorForRow の列で、書く先の行のエディタの種類が違えば文字から読みます。
        const target = { column, row: rowModel.getRow(viewIndex) as T | undefined };
        writes.push({
          viewIndex,
          colIndex,
          column,
          value: transferCellValue(value, { column, row: source }, target, current.localeTexts?.multiSelectSeparator),
        });
      }
    }
    writeCells(current, writes);
  };

  const fillRight = (current: ExcelShortcutCommandsArgs<T>) => {
    const { rowModel, orderedColumns } = current;
    // 追加(1.10.0 の実アプリの点検 E4-05): 入力行では、左の列の値(下書きの行の)を下書きのこの列へ。
    const liveActive = readLiveUiState(current).activeCell;
    if (entryAt(current, liveActive) !== undefined && liveActive !== null) {
      const column = orderedColumns[liveActive.col];
      let sourceColumn: GridColumn<T> | undefined;
      for (let colIndex = liveActive.col - 1; colIndex >= 0; colIndex -= 1) {
        const candidate = orderedColumns[colIndex];
        if (candidate !== undefined && !isSyntheticColumnKey(candidate.key)) {
          sourceColumn = candidate;
          break;
        }
      }
      if (column !== undefined && sourceColumn !== undefined) {
        const from = sourceColumn;
        writeEntryCell(current, liveActive, column, (draft) =>
          resolveCellParser(column, current.localeTexts?.multiSelectSeparator)(
            formatCellClipboardText(from, getCellValue(draft, from), draft, current.localeTexts?.multiSelectSeparator),
            draft,
          ),
        );
      }
      return;
    }
    const region = resolveRegion(current, readLiveUiState(current));
    if (region === null || hasUnloadedRows(current, region.startRow, region.endRow)) {
      return;
    }
    const regionCols = dataColumnsIn(orderedColumns, region.startCol, region.endCol);
    if (regionCols.length === 0) {
      return;
    }
    let sourceCol: number;
    let targetCols: number[];
    if (regionCols.length === 1) {
      // 1 列だけ: 左のデータ列(合成列は飛ばす)。
      sourceCol = -1;
      for (let colIndex = region.startCol - 1; colIndex >= 0; colIndex -= 1) {
        const column = orderedColumns[colIndex];
        if (column !== undefined && !isSyntheticColumnKey(column.key)) {
          sourceCol = colIndex;
          break;
        }
      }
      targetCols = regionCols;
    } else {
      sourceCol = regionCols[0];
      targetCols = regionCols.slice(1);
    }
    const sourceColumn = sourceCol < 0 ? undefined : orderedColumns[sourceCol];
    if (sourceColumn === undefined) {
      return;
    }
    const writes: ShortcutCellWrite<T>[] = [];
    for (const viewIndex of dataRowsIn(rowModel, region.startRow, region.endRow)) {
      const row = rowModel.getRow(viewIndex);
      if (isAggregateCell(rowModel, viewIndex, sourceColumn)) {
        continue;
      }
      // 列の種類が違うことがあるので、貼り付けと同じく文字にしてから入れる列のパーサで読みます。
      const separator = current.localeTexts?.multiSelectSeparator;
      const text = formatCellClipboardText(sourceColumn, getCellValue(row, sourceColumn), row, separator);
      for (const colIndex of targetCols) {
        const column = orderedColumns[colIndex];
        writes.push({ viewIndex, colIndex, column, value: resolveCellParser(column, separator)(text, row) });
      }
    }
    writeCells(current, writes);
  };

  const writeToday = (current: ExcelShortcutCommandsArgs<T>) => {
    const { rowModel, orderedColumns } = current;
    const activeCell = readLiveUiState(current).activeCell;
    const entry = rowModel.newRow;
    const onEntry = activeCell !== null && entry !== undefined && entry.index === activeCell.row;
    if (activeCell === null || (!onEntry && !isDataRow(rowModel, activeCell.row))) {
      return;
    }
    const column = orderedColumns[activeCell.col];
    if (column === undefined || isSyntheticColumnKey(column.key)) {
      return;
    }
    // 変更(1.11.0 / 行ごとのエディタ): エディタはその行で決めます(入力行で editorForRow のある列は、下書きの行を作ってから)。
    const editorRow = onEntry
      ? hasRowEditor(column)
        ? resolveEditRow(rowModel, activeCell.row, isColumnEditable(current.readOnly, column))
        : undefined
      : rowModel.getRow(activeCell.row);
    const type = resolveColumnEditor(column, editorRow)?.type;
    // 変更(1.11.0): 時刻の列にも書きません(日付は時刻として読めない)。日時の列は今日の日付と defaultTime。
    if (type === 'number' || type === 'checkbox' || type === 'select' || type === 'time') {
      return;
    }
    const text = formatLocalDate(current.now?.() ?? new Date());
    // 追加(1.10.0 / 入力行): 入力行では下書きへ書きます(打って確定したのと同じ。行になるのは行を出たとき)。
    if (onEntry) {
      writeEntryCell(current, activeCell, column, (draft) => resolveCellParser(column)(text, draft));
      return;
    }
    const row = rowModel.getRow(activeCell.row);
    writeCells(current, [{ viewIndex: activeCell.row, colIndex: activeCell.col, column, value: resolveCellParser(column)(text, row) }]);
  };

  const selectRows = (current: ExcelShortcutCommandsArgs<T>) => {
    const uiState = readLiveUiState(current);
    const rowCount = current.rowModel.getRowCount();
    const { activeCell, selection } = uiState;
    if (activeCell === null || rowCount === 0) {
      return;
    }
    let startRow = activeCell.row;
    let endRow = activeCell.row;
    if (selection?.type === 'cell') {
      const range = normalizeCellRange(selection.range);
      startRow = range.start.row;
      endRow = range.end.row;
    } else if (selection?.type === 'row') {
      startRow = Math.min(selection.startRow, selection.endRow);
      endRow = Math.max(selection.startRow, selection.endRow);
    } else if (selection?.type === 'col') {
      startRow = 0;
      endRow = rowCount - 1;
    }
    const { dispatch } = current;
    // 変更(1.19.0 / 複数の範囲): 最後の範囲だけを行へ広げ、足した範囲は残します(Ctrl + Space も同じ)。
    dispatch(gridActions.startRowSelection(Math.max(startRow, 0), activeCell.col, uiState.extraSelections ? 'keep' : undefined));
    dispatch(gridActions.updateRowSelection(Math.min(endRow, rowCount - 1)));
    dispatch(gridActions.endSelection());
    dispatch(gridActions.activateCell(activeCell));
  };

  const selectColumns = (current: ExcelShortcutCommandsArgs<T>) => {
    const uiState = readLiveUiState(current);
    const colCount = current.orderedColumns.length;
    const { activeCell, selection } = uiState;
    if (activeCell === null || colCount === 0) {
      return;
    }
    let startCol = activeCell.col;
    let endCol = activeCell.col;
    if (selection?.type === 'cell') {
      const range = normalizeCellRange(selection.range);
      startCol = range.start.col;
      endCol = range.end.col;
    } else if (selection?.type === 'col') {
      startCol = Math.min(selection.startCol, selection.endCol);
      endCol = Math.max(selection.startCol, selection.endCol);
    } else if (selection?.type === 'row') {
      startCol = 0;
      endCol = colCount - 1;
    }
    const { dispatch } = current;
    dispatch(gridActions.startColumnSelection(Math.max(startCol, 0), activeCell.row, uiState.extraSelections ? 'keep' : undefined));
    dispatch(gridActions.updateColumnSelection(Math.min(endCol, colCount - 1)));
    dispatch(gridActions.endSelection());
    dispatch(gridActions.activateCell(activeCell));
  };

  const handleKeyDown = (event: GridKeyboardEventLike): boolean => {
    const current = args;
    if (current === null || event.isComposing) {
      return false;
    }
    const { shortcuts } = current;
    const ctrlOrMeta = event.ctrlKey || event.metaKey;
    const key = event.key;
    let run: ((current: ExcelShortcutCommandsArgs<T>) => void) | null = null;
    if (key === ' ') {
      if (event.altKey) {
        return false;
      }
      // Shift + Space = 行を選ぶ / Ctrl + Space = 列を選ぶ(⌘ では受けない = Mac の Spotlight)。
      if (event.shiftKey && !ctrlOrMeta && shortcuts.selectRow) {
        run = selectRows;
      } else if (event.ctrlKey && !event.metaKey && !event.shiftKey && shortcuts.selectColumn) {
        run = selectColumns;
      }
    } else if (ctrlOrMeta && !event.altKey && !event.shiftKey) {
      const lower = key.toLowerCase();
      if (lower === 'd' && shortcuts.fillDown) {
        run = fillDown;
      } else if (lower === 'r' && shortcuts.fillRight) {
        run = fillRight;
      } else if (key === ';' && shortcuts.today) {
        run = writeToday;
      }
    }
    if (run === null) {
      return false;
    }
    event.preventDefault();
    run(current);
    return true;
  };

  const commitToSelection = (committedValue: unknown): EditorCommitResult => {
    const current = args;
    if (current === null) {
      return { status: 'noop' };
    }
    const { rowModel, orderedColumns } = current;
    const uiState = readLiveUiState(current);
    const editing = uiState.editingCell;
    if (editing === null) {
      return { status: 'noop' };
    }
    // 変更(1.19.0 / 複数の範囲): 範囲を足していれば、すべての範囲へ入れます(重なったセルは 1 回)。
    const regions: NonNullable<ReturnType<typeof resolveClearTarget>>[] = [];
    for (const range of getSelectionRanges(uiState)) {
      const region = resolveClearTarget(range, null, rowModel.getRowCount(), orderedColumns.length);
      if (region !== null) {
        regions.push(region);
      }
    }
    const inRegion = regions.some(
      (region) =>
        editing.row >= region.startRow &&
        editing.row <= region.endRow &&
        editing.col >= region.startCol &&
        editing.col <= region.endCol,
    );
    const first = regions[0];
    // 範囲が無い / 1 セル / 編集中のセルが範囲の外: ふつうの確定(方向なし = 動かない)。入力行もここ(範囲に入らない)。
    // 変更(RA-11): serverSide で範囲にまだ読み込んでいない行があるときも、ふつうの確定(編集中のセルだけ)。
    if (
      first === undefined ||
      !inRegion ||
      (regions.length === 1 && first.startRow === first.endRow && first.startCol === first.endCol) ||
      regions.some((region) => hasUnloadedRows(current, region.startRow, region.endRow))
    ) {
      return current.commitEdit(committedValue);
    }
    const editingColumn = orderedColumns[editing.col];
    const editingRow = rowModel.getRow(editing.row) as T | undefined;
    if (editingColumn === undefined || editingRow == null) {
      return current.commitEdit(committedValue);
    }
    // 編集中のセルの値は今のエディタの確定と同じく読み、通らなければエディタに知らせて編集を続けます。何も変えていなければ
    //   今の値のまま(書かない。FC-09 と同じ)。
    const currentValue = getCellValue(editingRow, editingColumn);
    const editingValue = isUnchangedEditorCommit(editingColumn, currentValue, committedValue, editingRow)
      ? currentValue
      : parseCommittedValue(editingColumn, committedValue, editingRow, current.localeTexts?.multiSelectSeparator);
    const decision = decideCellWrite(editingColumn, editingRow, editingValue, current.localeTexts);
    if (decision.action === 'reject') {
      return { status: 'rejected', message: decision.message };
    }
    // ほかの列へは、編集中のセルの値を貼り付けと同じ文字にしてから入れる列のパーサで読みます(同じ列は打った値と同じ読み方)。
    const separator = current.localeTexts?.multiSelectSeparator;
    const text = formatCellClipboardText(editingColumn, editingValue, editingRow, separator);
    const writes: ShortcutCellWrite<T>[] = [];
    const seen = new Set<string>();
    for (const region of regions) {
      for (const viewIndex of dataRowsIn(rowModel, region.startRow, region.endRow)) {
        const row = rowModel.getRow(viewIndex);
        for (const colIndex of dataColumnsIn(orderedColumns, region.startCol, region.endCol)) {
          const id = `${viewIndex}:${colIndex}`;
          if (seen.has(id)) {
            continue;
          }
          seen.add(id);
          const column = orderedColumns[colIndex];
          // 変更(1.11.0 の実アプリの点検 ED4-01): 同じ列でも editorForRow で行のエディタの種類が違えば、ほかの列と同じく文字から。
          const value =
            viewIndex === editing.row && colIndex === editing.col
              ? editingValue
              : column.key === editingColumn.key &&
                  !isEditorKindChange({ column: editingColumn, row: editingRow }, { column, row: row as T | undefined })
                ? copyCellValue(parseCommittedValue(column, committedValue, row, separator))
                : resolveCellParser(column, separator)(text, row);
          writes.push({ viewIndex, colIndex, column, value });
        }
      }
    }
    writeCells(current, writes);
    current.endEdit();
    return { status: 'committed' };
  };

  return { update, handleKeyDown, commitToSelection };
};
