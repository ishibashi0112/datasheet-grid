// 追加(Solid 版 段階 0-2): セルの操作のコマンド群です(React 非依存。React 版の GridShell.tsx の useCallback 群
//   tryStartEditCell / handleCellDoubleClick / toggleCheckboxCell / clearSelectedCells / selectEntireGrid を移設)。
//   Solid 版も同じ判断を使います(シェルごとに書き直さない)。
//   - tryStartEdit: 編集を始めてよいセルなら、今の値を初期値に編集を始めます(始めたら true)。ダブルクリック / Enter / F2 /
//     命令的 API の startEditing() の共通の入口です。チェックボックス列は編集を開かず(クリック / Space で切り替える)、
//     読み取り専用 / canEditCell / 列の editable は isViewCellEditable で見ます。
//   - toggleCheckbox: チェックボックスのセルの直接の切り替え(クリック / Space)。検証で reject の列は NG の値を書きません。
//   - writeCellValue: 1 セルへ値をそのまま書きます(renderCell の ctx.setValue。パースを通らない値なので、検証で reject の列の
//     NG の値だけを止め、書き換えてよいかの判定はしません = これまでどおり)。本体は純関数 writeCellValueTo で、React 版の
//     ctx.setValue は描いた時点の rows / rowModel / 書き込み口を渡します(setValue は後で呼ばれることがあり、描いた時点の
//     行の index と今の並びを混ぜると別の行へ書くため。別視点のレビュー)。
//   - clearSelectedCells: 選んだセル(無ければアクティブセル)の値を消します(Delete / Backspace)。
//   - selectEntireGrid: 表の全体を選び、アクティブセルは最初のデータのセル(合成列とラベル行を飛ばす)。
//   書き込みは clientSide = handleRowsChange(履歴のラッパ)、serverSide = applyServerSideCellEdits(書き戻し)です。
//   状態はイベントの時点の store から読みます(getUiState。controllers/liveUiState)。
import { gridActions, type GridUiAction } from '../model/gridActions';
import type { CellCoord, GridColumn, GridSelection, GridUiState, RowModel, SpreadsheetGridProps } from '../model/gridTypes.unbound';
import { buildClearCellEdits, clearCellsInSelection } from '../logic/clearCells';
import { toggleCheckboxValue } from '../logic/checkboxEditor';
import { resolveCellParser, writeRowsCell } from '../logic/editorValues';
import type { ServerSideCellEditInput } from '../logic/serverSideEdits';
import { decideCellWrite } from '../logic/validation';
import { getCellValue, isColumnEditable, isViewCellEditable, setCellValue } from '../utils/permissions';
import { getSelectableRowCount, isNewRowAt, resolveEditRow } from '../logic/newRow';
import { hasRowEditor, mayHaveEditorType, resolveColumnEditor, resolveStaticColumnEditor } from '../logic/columnEditor';
import { resolveFirstDataCell } from '../controllers/keyboardController';
import { readLiveUiState } from '../controllers/liveUiState';
import { isSyntheticColumnKey } from '../logic/detailRow';

// 変更(1.11.0 の実アプリの点検 ED3-03): 空の配列(何も選んでいない複数選択)も空です(空のセルの Delete で毎回書いていた)。
const isEmptyCellValue = (value: unknown): boolean =>
  value == null || value === '' || (Array.isArray(value) && value.length === 0);

export type CellCommandsArgs<T extends object> = {
  // clientSide の元の行(書き込みで作り直す)。serverSide では使いません。
  rows: T[];
  rowModel: RowModel<T>;
  // 論理 index の空間の列(ペイン順。セル座標の col と同じ並び)。
  orderedColumns: GridColumn<T>[];
  uiState: GridUiState;
  // イベントの時点の状態(store の getState)。省略は uiState。
  getUiState?: (() => GridUiState) | undefined;
  readOnly: boolean;
  canEditCell: SpreadsheetGridProps<T>['canEditCell'];
  // clientSide の書き込み口(履歴のラッパ)。未指定なら書きません。
  handleRowsChange: ((nextRows: T[]) => void) | undefined;
  // serverSide の書き込み口(dataSource.updateRows があるときだけ)。指定時は handleRowsChange より先に使います。
  applyServerSideCellEdits: ((edits: ServerSideCellEditInput<T>[]) => number) | undefined;
  // 初期値を入れて編集を始めます(controllers/editController の startEditWithValue)。
  startEditWithValue: (cell: CellCoord, initialValue: string) => void;
  dispatch: (action: GridUiAction) => void;
};

// 書き込み先(clientSide = rows を作り直して handleRowsChange / serverSide = applyServerSideCellEdits)。
export type CellWriteTarget<T extends object> = Pick<
  CellCommandsArgs<T>,
  'rows' | 'rowModel' | 'handleRowsChange' | 'applyServerSideCellEdits'
>;

// 1 セルへ値をそのまま書きます。viewIndex は target.rowModel の並びの index です。
export const writeCellValueTo = <T extends object>(
  target: CellWriteTarget<T>,
  viewIndex: number,
  row: T,
  column: GridColumn<T>,
  nextValue: unknown,
): void => {
  const { rows, rowModel, handleRowsChange, applyServerSideCellEdits } = target;
  // reject の列は検証 NG の値を書きません。
  if (decideCellWrite(column, row, nextValue).action === 'reject') {
    return;
  }
  // 追加(1.10.0 / 入力行): 入力行は下書きへ書きます(変わらなければ書かない)。
  const entry = rowModel.newRow;
  if (entry !== undefined && entry.index === viewIndex) {
    const current = entry.peekRow() ?? row;
    if (!Object.is(getCellValue(current, column), nextValue)) {
      entry.writeRow(setCellValue(current, column, nextValue));
    }
    return;
  }
  // serverSide は書き戻しへ流します(楽観更新は serverSide の機能の側)。
  if (applyServerSideCellEdits) {
    applyServerSideCellEdits([{ viewIndex, column, value: nextValue }]);
    return;
  }
  if (!handleRowsChange) {
    return;
  }
  // 元の行が引けなければ書きません(別の行へ書かない)。
  const originalRowIndex = rowModel.getSourceIndex(viewIndex);
  if (originalRowIndex === undefined) {
    return;
  }
  handleRowsChange(writeRowsCell(rows, originalRowIndex, column, nextValue));
};

export type CellCommands<T extends object> = {
  update: (args: CellCommandsArgs<T>) => void;
  tryStartEdit: (cell: CellCoord) => boolean;
  // 追加(1.15.0 / ページ送り): 渡した行モデルの番号のセルの編集を始められるか(始めない)。
  canStartEdit: (cell: CellCoord, rowModel: RowModel<T>) => boolean;
  toggleCheckbox: (cell: CellCoord) => void;
  writeCellValue: (viewIndex: number, row: T, column: GridColumn<T>, nextValue: unknown) => void;
  // 変更(1.18.0 / 右クリックの標準の項目): scope を渡すと今の選択の代わりにその範囲を消します(選択そのものは変えない)。
  //   変更(1.19.0 / 複数の範囲): scope の extraSelections(足した範囲)も消します。
  clearSelectedCells: (scope?: {
    selection: GridUiState['selection'];
    activeCell: CellCoord;
    extraSelections?: GridUiState['extraSelections'];
  }) => void;
  // 追加(1.18.0 の点検 MN4-03 / MN3-01): そのセル(ページの中の番号)を書き換えられるか(読み取り専用 / canEditCell = ツリーデータの
  //   集計のセルを含む / 列の editable / 合成列 / データの行でない行)。右クリックの切り取り・内容を消すを押せない形にするのに使う。
  canWriteCell: (cell: CellCoord) => boolean;
  selectEntireGrid: () => void;
};

export const createCellCommands = <T extends object>(): CellCommands<T> => {
  let args: CellCommandsArgs<T> | null = null;

  const update = (next: CellCommandsArgs<T>) => {
    args = next;
  };

  // そのセルを書き換えてよいか(読み取り専用 / canEditCell / 列の editable / グループ行・ラベル行)。
  const canWrite = (current: CellCommandsArgs<T>, viewIndex: number, colIndex: number, row: T, column: GridColumn<T>) =>
    isViewCellEditable(
      { readOnly: current.readOnly, canEditCell: current.canEditCell },
      current.rowModel,
      viewIndex,
      colIndex,
      row,
      column,
    );

  // 編集を始めてよいセルなら、その行(入力行は下書きの行)。rowModel は既定で今の行モデル(1.15.0 / ページ送り: ほかのページの
  //   セルは区切る前の行モデルで見る)。
  const resolveStartEdit = (current: CellCommandsArgs<T>, cell: CellCoord, rowModel: RowModel<T>) => {
    const column = current.orderedColumns[cell.col];
    // チェックボックス列は直接切り替える方式なので編集を開きません(ダブルクリックはクリック 2 回として扱う)。
    // 変更(1.11.0 / 行ごとのエディタ): editorForRow のある列は、その行のエディタで決めます(行を読んだ後)。
    if (!column || (!hasRowEditor(column) && resolveStaticColumnEditor(column)?.type === 'checkbox')) {
      return null;
    }
    // 変更(1.10.0 / 入力行): 入力行では下書きの行(初めてなら createRow で作る。列が編集できなければ作らない)。
    const row = resolveEditRow(rowModel, cell.row, isColumnEditable(current.readOnly, column));
    if (
      !row ||
      resolveColumnEditor(column, row)?.type === 'checkbox' ||
      !isViewCellEditable({ readOnly: current.readOnly, canEditCell: current.canEditCell }, rowModel, cell.row, cell.col, row, column)
    ) {
      return null;
    }
    return { row, column };
  };

  const tryStartEdit = (cell: CellCoord): boolean => {
    if (args === null) {
      return false;
    }
    const target = resolveStartEdit(args, cell, args.rowModel);
    if (target === null) {
      return false;
    }
    args.startEditWithValue(cell, String(getCellValue(target.row, target.column) ?? ''));
    return true;
  };

  const canStartEdit = (cell: CellCoord, rowModel: RowModel<T>): boolean =>
    args !== null && resolveStartEdit(args, cell, rowModel) !== null;

  // 最新の状態(update で受けた値)へ書きます。チェックボックスの切り替えは今の並びの行を読んで書くので一致します。
  const writeCellValue = (viewIndex: number, row: T, column: GridColumn<T>, nextValue: unknown) => {
    if (args !== null) {
      writeCellValueTo(args, viewIndex, row, column, nextValue);
    }
  };

  const toggleCheckbox = (cell: CellCoord) => {
    if (args === null) {
      return;
    }
    const { rowModel, orderedColumns, handleRowsChange, applyServerSideCellEdits } = args;
    // 書き込み口はどちらか(clientSide = handleRowsChange / serverSide = applyServerSideCellEdits)があれば進みます。
    if (!handleRowsChange && !applyServerSideCellEdits) {
      return;
    }
    const column = orderedColumns[cell.col];
    if (!column || !mayHaveEditorType(column, 'checkbox')) {
      return;
    }
    // 変更(1.10.0 / 入力行): 入力行では下書きの行(writeCellValue が下書きへ書く)。
    const row = resolveEditRow(rowModel, cell.row, isColumnEditable(args.readOnly, column));
    // 変更(1.11.0 / 行ごとのエディタ): その行のエディタがチェックボックスのときだけ。
    const editor = row === undefined ? undefined : resolveColumnEditor(column, row);
    if (!row || editor?.type !== 'checkbox' || !canWrite(args, cell.row, cell.col, row, column)) {
      return;
    }
    writeCellValue(cell.row, row, column, toggleCheckboxValue(getCellValue(row, column), editor));
  };

  // 書き込みは貼り付けと同じく view → 元の行の解決 + 書き換えてよいかの判定で、1 セルも変わらなければ書きません
  //   (元に戻すの履歴に何もしない変更を積まない)。消した値は「空の文字を貼り付けた」のと同じ規則です。
  const clearSelectedCells: CellCommands<T>['clearSelectedCells'] = (scope) => {
    if (args === null) {
      return;
    }
    const current = args;
    const { rows, rowModel, orderedColumns, handleRowsChange, applyServerSideCellEdits } = current;
    const live = scope ?? readLiveUiState(current);
    const { selection, activeCell } = live;
    const viewRowCount = rowModel.getRowCount();
    // 追加(1.19.0 / 複数の範囲): 範囲を足していれば、すべての範囲を消します(重なったセルは 1 回。1 回の書き込み)。
    const extras = live.extraSelections;
    let ranges: GridSelection[] = extras === undefined ? [selection] : [...extras, selection];
    // 追加(1.10.0 / 入力行): 入力行(アクティブセルだけが入る)では下書きのセルを消します(空の文字を貼ったのと同じ値)。
    if (activeCell !== null && isNewRowAt(rowModel, activeCell.row) && selection?.type !== 'col') {
      const column = orderedColumns[activeCell.col];
      const draft = rowModel.newRow?.hasDraft() ? rowModel.newRow.peekRow() : undefined;
      if (column !== undefined && draft !== undefined && canWrite(current, activeCell.row, activeCell.col, draft, column)) {
        const clearedValue = resolveCellParser(column)('', draft);
        const value = getCellValue(draft, column);
        if (
          !(Object.is(value, clearedValue) || (isEmptyCellValue(value) && isEmptyCellValue(clearedValue))) &&
          decideCellWrite(column, draft, clearedValue).action !== 'reject'
        ) {
          rowModel.newRow?.writeRow(setCellValue(draft, column, clearedValue));
        }
      }
      // 変更(1.19.0 / 複数の範囲): 足した範囲(入力行の手前で切ってある)があれば、続けてそれも消します(下書きとは別の書き込み)。
      if (extras === undefined) {
        return;
      }
      ranges = [...extras];
    }
    // serverSide は見えている行を走査してセルの編集の集まりを作り、書き戻しへ流します(全件の rows が無いため)。
    //   読み込んでいない行(スケルトン)は飛ばします。
    if (applyServerSideCellEdits) {
      const edits: ServerSideCellEditInput<T>[] = [];
      const seen = new Set<string>();
      for (const range of ranges) {
        for (const edit of buildClearCellEdits({
          getRow: (viewIndex) => rowModel.getRow(viewIndex),
          columns: orderedColumns,
          selection: range,
          activeCell,
          viewRowCount,
          canWriteCell: (viewIndex, colIndex, row, column) => canWrite(current, viewIndex, colIndex, row, column),
        })) {
          const id = `${edit.viewIndex}\u0000${edit.column.key}`;
          if (!seen.has(id)) {
            seen.add(id);
            edits.push(edit);
          }
        }
      }
      if (edits.length > 0) {
        applyServerSideCellEdits(edits);
      }
      return;
    }
    if (!handleRowsChange) {
      return;
    }
    let nextRows = rows;
    let changed = false;
    for (const range of ranges) {
      const result = clearCellsInSelection({
        rows: nextRows,
        resolveSourceIndex: (viewIndex) => rowModel.getSourceIndex(viewIndex),
        columns: orderedColumns,
        selection: range,
        activeCell,
        viewRowCount,
        // canEditCell の rowIndex はビュー行の index(表示 / 編集開始と同じ。audit RD-4)。
        canWriteCell: (_originalRowIndex, colIndex, row, column, viewIndex) =>
          canWrite(current, viewIndex, colIndex, row, column),
      });
      nextRows = result.nextRows;
      changed ||= result.changed;
    }
    if (changed) {
      handleRowsChange(nextRows);
    }
  };

  const canWriteCell: CellCommands<T>['canWriteCell'] = (cell) => {
    const current = args;
    if (current === null) {
      return false;
    }
    const { rowModel } = current;
    const column = current.orderedColumns[cell.col];
    if (column === undefined || isSyntheticColumnKey(column.key) || !isColumnEditable(current.readOnly, column)) {
      return false;
    }
    if (
      rowModel.getLabelRow?.(cell.row) !== undefined ||
      rowModel.getGroupRow?.(cell.row) !== undefined ||
      rowModel.getRemovedRow?.(cell.row) !== undefined
    ) {
      return false;
    }
    const row = isNewRowAt(rowModel, cell.row) ? resolveEditRow(rowModel, cell.row) : rowModel.getRow(cell.row);
    return row != null && canWrite(current, cell.row, cell.col, row, column);
  };

  const selectEntireGrid = () => {
    if (args === null) {
      return;
    }
    const { rowModel, orderedColumns, dispatch } = args;
    // 変更(1.10.0 / 入力行): 入力行は範囲に入れません。
    const viewRowCount = getSelectableRowCount(rowModel);
    if (viewRowCount === 0 || orderedColumns.length === 0) {
      return;
    }
    dispatch(gridActions.startSelection({ row: 0, col: 0 }));
    dispatch(gridActions.updateSelection({ row: viewRowCount - 1, col: orderedColumns.length - 1 }));
    dispatch(gridActions.endSelection());
    // 範囲は表の全体のまま、アクティブセルは最初のデータのセル(合成列とラベル行を飛ばす。Tab の最初の止まり先と同じ)。
    //   合成列はどの並びでも先頭にまとまっているので、ペイン順の列で数えても見える列の順と同じ index です。
    dispatch(gridActions.activateCell(resolveFirstDataCell(rowModel, orderedColumns)));
  };

  return { update, tryStartEdit, canStartEdit, toggleCheckbox, writeCellValue, clearSelectedCells, canWriteCell, selectEntireGrid };
};