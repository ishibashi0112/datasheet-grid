import type {
  CellCoord,
  ColumnFilterValue,
  GridColumn,
  GridFilterState,
  GridRowKey,
  GridSelection,
  GridSortEntry,
  RowSelectionState,
} from './gridTypes.unbound';

// 追加(1.19.0 / 複数の範囲): 選択を始めるときの足した範囲の扱い。'add' = 今の範囲を残して新しい範囲を足す(Ctrl / ⌘)、
//   'keep' = 足した範囲を残して最後の範囲を選び直す(Shift で最後の範囲を広げる)。無い = 足した範囲を外す(今までどおり)。
export type GridSelectionExtra = 'add' | 'keep';

// 追加: Grid UI action の union 型です。
export type GridUiAction =
  | { type: 'cell/activate'; cell: CellCoord | null }
  | { type: 'selection/start'; cell: CellCoord; extra?: GridSelectionExtra }
  | { type: 'selection/update'; cell: CellCoord }
  // 変更(段階 2 の確かめ直し S-N3): col / row はアクティブセルが無いときの列 / 行(未指定は 0)。
  | { type: 'rowSelection/start'; row: number; col?: number; extra?: GridSelectionExtra }
  | { type: 'rowSelection/update'; row: number }
  | { type: 'columnSelection/start'; col: number; row?: number; extra?: GridSelectionExtra }
  | { type: 'columnSelection/update'; col: number }
  | { type: 'selection/end' }
  | { type: 'selection/clear' }
  // 追加(1.19.0 / 複数の範囲): 範囲をまとめて置きます(足した順。最後がアクティブセルのある範囲)。active が無ければ最後の範囲の
  //   始まり(範囲が無ければアクティブセルはそのまま)。selectRanges・元に戻す・足した範囲を外すときに使います。
  | { type: 'selection/setRanges'; ranges: readonly NonNullable<GridSelection>[]; active?: CellCoord | null | undefined }
  // 追加(監査 B-05 補足): 表示行数の変化に合わせて activeCell / selection を範囲内へ詰めます。
  // 変更(1.0.2 / 2026-11-09 実アプリの総点検 C-02): 列の数(colCount)も渡せます(省略 = 列は詰めない)。
  | { type: 'selection/clampToRowCount'; rowCount: number; colCount?: number }
  // 追加(1.2.0 / 2026-11-09 実アプリの総点検 B-04): 並びが変わったとき、アクティブセルを追っている行の新しい位置へ動かします
  //   (activeCellFollows: 'row')。選択はアクティブセルの行だけの範囲なら一緒に動かし、何行かの範囲はアクティブセルの 1 セルにします。
  | { type: 'selection/followActiveRow'; row: number; rowCount?: number | undefined }
  // 追加(1.2.0 の確かめ直し B): 並びが変わって何行かにまたがる範囲の中の行が入れ替わったとき(アクティブセルの行は動かない)、
  //   範囲を外してアクティブセルの 1 セルにします(activeCellFollows: 'row')。アクティブセルはそのまま(同じ参照)。
  | { type: 'selection/collapseToActiveCell' }
  | { type: 'edit/start'; cell: CellCoord }
  // 追加(1.2.0 の確かめ直し J): 編集中に並びが変わり、編集中のセルを同じ行 / 列の新しい位置へ移します(editController)。
  //   アクティブセルと選択も selection/followActiveRow と同じ規則で付いていきます(これまでは edit/start で移していて、
  //   選択だけ元の位置に残り、Escape の後のコピー・削除が別の行に当たっていた)。
  | { type: 'edit/retarget'; cell: CellCoord; rowCount?: number | undefined }
  | { type: 'edit/stop' }
  | {
      type: 'column/resizeStart';
      columnKey: string;
      startX: number;
      startWidth: number;
      minWidth: number;
      // 変更(②-S4 仕上げ): maxWidth を任意化。未指定なら reducer 側で上限なし
      //   (Number.POSITIVE_INFINITY)になります。呼び出し側が旧 1000 を渡していたため、
      //   maxWidth 未指定列を autoSize(上限なし)後に手動リサイズすると 1000 へ
      //   スナップしていた不具合を解消します(autoSize と手動リサイズの上限規則を一致)。
      maxWidth?: number;
      // 追加(1.6.0 / 列見出しの多段化): グループの幅を変えるとき、合計の幅から中の列の幅を決める関数。
      resolveWidths?: (nextTotal: number) => Record<string, number>;
    }
  | { type: 'column/resizeUpdate'; clientX: number }
  | { type: 'column/resizeEnd' }
  | { type: 'columnWidths/sync'; widths: Record<string, number> }
  | { type: 'columnWidths/reset'; widths: Record<string, number> }
  | {
      type: 'columnWidths/reconcile';
      prevColumns: readonly GridColumn<unknown>[] | null;
      nextColumns: readonly GridColumn<unknown>[];
    }
  | { type: 'filter/setGlobal'; value: string }
  | { type: 'filter/setColumn'; columnKey: string; value: ColumnFilterValue }
  | { type: 'filter/clearColumn'; columnKey: string }
  | { type: 'filter/resetAll' }
  // 追加(state #1): applyState 用に filters 全体を 1 dispatch で置換します(globalText + columnFilters)。
  | { type: 'filter/setAll'; filters: GridFilterState }
  | { type: 'sort/set'; entries: GridSortEntry[] }
  | { type: 'sort/clear' }
  // 追加(行選択): チェックボックス行選択の状態を丸ごと設定します(次状態は純ロジックで算出済み)。
  //   既存の rowSelection/start|update(セル範囲の行選択)とは別物です。
  | { type: 'rowSelect/set'; state: RowSelectionState }
  // 追加(grouping ②): 行グルーピングのグループ開閉です。toggle は 1 キーの反転、set は
  //   丸ごと置換(すべて展開 = 空集合 / すべて折りたたみ = collectAllGroupKeys の全キー)。
  // 追加(grouping ④): setCollapsed は 1 キーの明示指定です(reducer 内で現在集合へ合成する
  //   ため、同一イベント内の連続 dispatch でも stale 読みなしで積み重なります)。
  | { type: 'group/toggleCollapsed'; groupKey: string }
  | { type: 'group/setCollapsed'; groupKey: string; collapsed: boolean }
  | { type: 'group/setCollapsedKeys'; keys: ReadonlySet<string> }
  // 追加(detail ②): 展開行(detail)の開閉です。キーは rowKeyGetter の値(GridRowKey)。
  //   toggle は 1 キーの反転、setExpanded は 1 キーの明示指定(reducer 内で現在集合へ合成)、
  //   setKeys は丸ごと置換(すべて閉じる = 空集合)。
  // 追加(1.6.0 / 列見出しの多段化): 列のグループの開閉です(setOpen は 1 つ、setClosedKeys は丸ごと置き換え)。
  | { type: 'columnGroup/setOpen'; groupKey: string; open: boolean }
  | { type: 'columnGroup/setClosedKeys'; keys: ReadonlySet<string> }
  // 追加(1.9.0 / ツリーデータ): 木の行の開閉です。setOpen は何行か(revealRow は祖先をまとめて開く)、setAll はすべて開く / 閉じる、
  //   setClosedKeys は initialState / applyState の closedTreeRows(ほかは開く)。filterSignature は絞り込みの条件の文字列(絞り込みの
  //   間は控えへ。無ければ null)。
  | { type: 'tree/setOpen'; rowKeys: readonly GridRowKey[]; open: boolean; filterSignature: string | null }
  | { type: 'tree/setAll'; open: boolean; filterSignature: string | null }
  | { type: 'tree/setClosedKeys'; keys: readonly GridRowKey[] }
  // 追加(1.15.0 / ページ送り): ページと 1 ページの行の数(pageSize の undefined = pagination.pageSize の値へ戻す)を置き換えます。
  //   どちらかが変わったら、アクティブセルは新しいページの activeRow 行(省略 = 先頭の行)・同じ列へ、選択はその 1 セル(アクティブ
  //   セルが無ければ選択も外す)、編集とドラッグは終えます。
  | {
      type: 'pagination/set';
      page: number;
      pageSize: number | undefined;
      activeRow?: number | undefined;
      // 編集を終えずに残す(エディタの控えが行のキーで付いていくか、ほかのページへ出たら打ちかけを確定する = editController)。
      keepEdit?: boolean | undefined;
    }
  | { type: 'detail/toggle'; rowKey: GridRowKey }
  | { type: 'detail/setExpanded'; rowKey: GridRowKey; expanded: boolean }
  | { type: 'detail/setKeys'; keys: ReadonlySet<GridRowKey> }
  // 追加(1.16.0 の実アプリの点検 CS6-01): セルの結合が変わった後に、アクティブセルを結合の左上へ・範囲の選択を結合を含むように
  //   寄せ直します(機能 cellSpan のエンジンだけが扱う。reducer 本体は何もしない)。
  | { type: 'cellSpan/follow' };

// 追加: action creator 群です。UI から文字列リテラルを散らさないために定義します。
export const gridActions = {
  activateCell: (cell: CellCoord | null): GridUiAction => ({
    type: 'cell/activate',
    cell,
  }),
  startSelection: (cell: CellCoord, extra?: GridSelectionExtra): GridUiAction =>
    extra === undefined ? { type: 'selection/start', cell } : { type: 'selection/start', cell, extra },
  updateSelection: (cell: CellCoord): GridUiAction => ({
    type: 'selection/update',
    cell,
  }),
  startRowSelection: (row: number, col?: number, extra?: GridSelectionExtra): GridUiAction => {
    const action: Extract<GridUiAction, { type: 'rowSelection/start' }> = { type: 'rowSelection/start', row };
    if (col !== undefined) {
      action.col = col;
    }
    if (extra !== undefined) {
      action.extra = extra;
    }
    return action;
  },
  updateRowSelection: (row: number): GridUiAction => ({
    type: 'rowSelection/update',
    row,
  }),
  startColumnSelection: (col: number, row?: number, extra?: GridSelectionExtra): GridUiAction => {
    const action: Extract<GridUiAction, { type: 'columnSelection/start' }> = { type: 'columnSelection/start', col };
    if (row !== undefined) {
      action.row = row;
    }
    if (extra !== undefined) {
      action.extra = extra;
    }
    return action;
  },
  updateColumnSelection: (col: number): GridUiAction => ({
    type: 'columnSelection/update',
    col,
  }),
  endSelection: (): GridUiAction => ({
    type: 'selection/end',
  }),
  clearSelection: (): GridUiAction => ({
    type: 'selection/clear',
  }),
  // 追加(1.19.0 / 複数の範囲)。
  setSelectionRanges: (
    ranges: readonly NonNullable<GridSelection>[],
    active?: CellCoord | null,
  ): GridUiAction =>
    active === undefined ? { type: 'selection/setRanges', ranges } : { type: 'selection/setRanges', ranges, active },
  startEdit: (cell: CellCoord): GridUiAction => ({
    type: 'edit/start',
    cell,
  }),
  stopEdit: (): GridUiAction => ({
    type: 'edit/stop',
  }),
  startColumnResize: (
    columnKey: string,
    startX: number,
    startWidth: number,
    minWidth: number,
    // 変更(②-S4 仕上げ): 任意化。未指定は reducer で上限なしに既定化されます。
    maxWidth?: number,
  ): GridUiAction => ({
    type: 'column/resizeStart',
    columnKey,
    startX,
    startWidth,
    minWidth,
    maxWidth,
  }),
  updateColumnResize: (clientX: number): GridUiAction => ({
    type: 'column/resizeUpdate',
    clientX,
  }),
  endColumnResize: (): GridUiAction => ({
    type: 'column/resizeEnd',
  }),
  syncColumnWidths: (widths: Record<string, number>): GridUiAction => ({
    type: 'columnWidths/sync',
    widths,
  }),
  // 追加(B3): columns 同期用のフル置換版です(merge の syncColumnWidths とは別物)。
  //   列定義から columnWidths を作り直し、渡されていないキー(= flex 列や除去列)は捨てます。
  //   これにより「実行時に fixed→flex へ切替えた列」の古い固定エントリを一掃できます。
  resetColumnWidths: (widths: Record<string, number>): GridUiAction => ({
    type: 'columnWidths/reset',
    widths,
  }),
  // 追加(監査 RD-5 / M-03): columns prop 変化時の整合です。参照変化だけではエントリを消さず、
  //   列の削除 / flex 変化 / width の指定し直しがあった列のエントリだけを捨てます(logic/columnWidthState)。
  // 追加(監査 B-05 補足): 表示行数(viewRowCount)が減ったとき、はみ出した activeCell / selection を
  //   範囲内へ詰めます(はみ出しが無ければ no-op)。
  //   変更(1.0.2 / 2026-11-09 実アプリの総点検 C-02): 列の数(colCount)を渡すと、列が減ったときのはみ出しも詰めます。
  // 追加(1.2.0 / B-04): アクティブセルを追っている行の新しい位置(ビュー行 index)へ動かします。
  followActiveRow: (row: number, rowCount?: number): GridUiAction => ({ type: 'selection/followActiveRow', row, rowCount }),
  // 追加(1.2.0 の確かめ直し J): 編集中のセルを新しい位置へ(アクティブセルと選択も付いていく)。
  retargetEdit: (cell: CellCoord, rowCount?: number): GridUiAction => ({ type: 'edit/retarget', cell, rowCount }),
  // 追加(1.2.0 の確かめ直し B): 範囲を外してアクティブセルの 1 セルにします(アクティブセルは動かさない)。
  collapseSelectionToActiveCell: (): GridUiAction => ({ type: 'selection/collapseToActiveCell' }),
  clampSelectionToRowCount: (rowCount: number, colCount?: number): GridUiAction => ({
    type: 'selection/clampToRowCount',
    rowCount,
    ...(colCount === undefined ? {} : { colCount }),
  }),
  reconcileColumnWidths: <T,>(
    prevColumns: readonly GridColumn<T>[] | null,
    nextColumns: readonly GridColumn<T>[],
  ): GridUiAction => ({
    type: 'columnWidths/reconcile',
    prevColumns: prevColumns as unknown as readonly GridColumn<unknown>[] | null,
    nextColumns: nextColumns as unknown as readonly GridColumn<unknown>[],
  }),
  setGlobalFilter: (value: string): GridUiAction => ({
    type: 'filter/setGlobal',
    value,
  }),
  setColumnFilter: (
    columnKey: string,
    value: ColumnFilterValue,
  ): GridUiAction => ({
    type: 'filter/setColumn',
    columnKey,
    value,
  }),
  clearColumnFilter: (columnKey: string): GridUiAction => ({
    type: 'filter/clearColumn',
    columnKey,
  }),
  resetAllFilters: (): GridUiAction => ({
    type: 'filter/resetAll',
  }),
  // 追加(state #1): filters 全体を 1 dispatch で置換します(applyState 用)。globalText + columnFilters を
  //   まとめて差し替え、merge ではなくフル置換します(渡されない列フィルターは消えます)。
  setAllFilters: (filters: GridFilterState): GridUiAction => ({
    type: 'filter/setAll',
    filters,
  }),
  // 変更(MS-1): 単一(columnKey, direction) → エントリ配列まるごと set にしました。
  //   配列の組み立て(置換/追加/除去)は呼び出し側で行い、reducer/action は薄いまま保ちます。
  setSort: (entries: GridSortEntry[]): GridUiAction => ({
    type: 'sort/set',
    entries,
  }),
  clearSort: (): GridUiAction => ({
    type: 'sort/clear',
  }),
  // 追加(行選択): 算出済みの行選択状態を設定します。
  setRowSelectionState: (state: RowSelectionState): GridUiAction => ({
    type: 'rowSelect/set',
    state,
  }),
  // 追加(grouping ②): グループ開閉の反転 / 丸ごと置換です。
  toggleGroupCollapsed: (groupKey: string): GridUiAction => ({
    type: 'group/toggleCollapsed',
    groupKey,
  }),
  // 追加(grouping ④): 1 キーの明示開閉です(命令的 API setGroupCollapsed 用)。
  setGroupCollapsed: (groupKey: string, collapsed: boolean): GridUiAction => ({
    type: 'group/setCollapsed',
    groupKey,
    collapsed,
  }),
  setCollapsedGroupKeys: (keys: ReadonlySet<string>): GridUiAction => ({
    type: 'group/setCollapsedKeys',
    keys,
  }),
  // 追加(1.6.0 / 列見出しの多段化): 列のグループの開閉 / 丸ごと置換です。
  setColumnGroupOpen: (groupKey: string, open: boolean): GridUiAction => ({
    type: 'columnGroup/setOpen',
    groupKey,
    open,
  }),
  setClosedColumnGroupKeys: (keys: ReadonlySet<string>): GridUiAction => ({
    type: 'columnGroup/setClosedKeys',
    keys,
  }),
  // 追加(1.9.0 / ツリーデータ): 木の行の開閉 / すべて開く・閉じる / 閉じた行のキーで置き換え。
  setTreeRowsOpen: (rowKeys: readonly GridRowKey[], open: boolean, filterSignature: string | null): GridUiAction => ({
    type: 'tree/setOpen',
    rowKeys,
    open,
    filterSignature,
  }),
  setAllTreeRowsOpen: (open: boolean, filterSignature: string | null): GridUiAction => ({
    type: 'tree/setAll',
    open,
    filterSignature,
  }),
  setClosedTreeRowKeys: (keys: readonly GridRowKey[]): GridUiAction => ({
    type: 'tree/setClosedKeys',
    keys,
  }),
  // 追加(1.15.0 / ページ送り): ページ(0 始まり)と 1 ページの行の数(undefined = pagination.pageSize の値)。
  //   keepEdit(1.15.0 のレビュー)= ページが勝手に替わる(行が減って寄せた・自動の大きさ)・applyState のときは編集を終えずに残し、
  //   editController が行のキーで付いていく / 打ちかけを確定する(終えると打ちかけが消えていた)。
  setPage: (page: number, pageSize: number | undefined, activeRow?: number, keepEdit?: boolean): GridUiAction => {
    const action: Extract<GridUiAction, { type: 'pagination/set' }> = { type: 'pagination/set', page, pageSize };
    if (activeRow !== undefined) {
      action.activeRow = activeRow;
    }
    if (keepEdit === true) {
      action.keepEdit = true;
    }
    return action;
  },
  // 追加(detail ②): 展開行の反転 / 明示開閉 / 丸ごと置換です。
  toggleDetailRow: (rowKey: GridRowKey): GridUiAction => ({
    type: 'detail/toggle',
    rowKey,
  }),
  setDetailRowExpanded: (rowKey: GridRowKey, expanded: boolean): GridUiAction => ({
    type: 'detail/setExpanded',
    rowKey,
    expanded,
  }),
  setExpandedDetailRowKeys: (keys: ReadonlySet<GridRowKey>): GridUiAction => ({
    type: 'detail/setKeys',
    keys,
  }),
  // 追加(1.16.0 の実アプリの点検 CS6-01): 結合が変わった後の寄せ直し。
  followCellSpans: (): GridUiAction => ({ type: 'cellSpan/follow' }),
};