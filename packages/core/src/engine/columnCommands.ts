// 追加(本体分解 E-4a): 列まわりのコマンド群です(React 非依存。旧 SpreadsheetGrid.tsx の「column pinning」
//   「column autosize」「column chooser actions」「filter management panel actions(クリア系)」「列リセット」
//   「sort」「sort management panel actions」の useCallback 群を移設)。
//   - update(args) で最新の props / state / 連携先(メニュー閉鎖 / パネル開閉 / autosize ランナー)を受け取り、
//     各コマンドは呼び出し時点の args を読みます(旧 useCallback の deps 閉包と同じ鮮度。update はレイアウト
//     effect で毎レンダー呼ばれる)。コマンドの参照は恒久安定です(パネル / メニューの memo 維持)。
//   - columns は controlled props のため、列定義の変更は onColumnsChange 経由で反映します(内部 state は持たず、
//     Grid 外から変えた場合と同じ経路に一本化)。その際「現在の解決済み幅」を column defs の width へ書き戻します
//     (列定義と列幅 state を揃えておく。columns 変化時の整合 reconcileColumnWidths は width がエントリと同値なら
//     エントリを保全する。監査 RD-5 / M-03)。
//   - 固定 / 表示 / 並び順の変更は orderedColumns の視覚順(= selection / activeCell の論理 index 空間)を変えるため、
//     選択・アクティブセル・編集を破棄します(AG Grid も pin 変更で range selection をクリア)。
//     変更(1.3.0 / Solid 版の品質の段 2 S12-01): アクティブセルは列のキーに付いていきます(新しい列が届いた update で
//     その列の位置へ。隠した列なら同じ位置)。選択はアクティブセルの 1 セルにし、編集は止めます。グループ化の変更は
//     行も入れ替わるので今までどおり破棄します。
//   - 列リセット用の「初期 column defs スナップショット」は最初の update で退避します(以後 columns が変わっても
//     更新しない = ユーザー操作後の状態を「初期」と誤認しない。Map の挿入順が初期の並び順)。
import type { CellCoord, GridColumn, GridColumnPinned, GridSortState, GridUiState } from '../model/gridTypes.unbound';
import { gridActions, type GridUiAction } from '../model/gridActions';
import type { ColumnGroupResizeStart } from '../logic/columnGroupCells';
import { keepGroupColumnOrder, reorderColumnsByPaneKeepingGroupOrder } from '../logic/geometry';
import { buildResetColumns, type InitialColumnState } from '../logic/columnReset';
import type { ToolPanelTab } from '../controllers/toolPanelController';
import {
  addSortEntry,
  moveSortEntry,
  nextSortEntries,
  removeSortEntryAt,
  setSortEntryColumn,
  setSortEntryDirection,
} from '../logic/sorting';

export type ColumnCommandsArgs<T> = {
  // consumer の全列定義(非表示含む)。
  columns: GridColumn<T>[];
  visibleColumns: GridColumn<T>[];
  orderedColumns: GridColumn<T>[];
  // 現在の解決済み列幅(flex 解決済み。columns へ書き戻す元)。
  columnWidths: Record<string, number>;
  onColumnsChange: ((columns: GridColumn<T>[]) => void) | undefined;
  dispatch: (action: GridUiAction) => void;
  // 追加(1.3.0 / S12-01): store の今の状態(アクティブセルを読む)。省略 = 列を変えたらアクティブセルを外す(1.2 まで)。
  getUiState?: (() => GridUiState) | undefined;
  enableSorting: boolean;
  sort: GridSortState;
  globalFilterText: string;
  // 連携先(いずれも参照安定なコントローラのメソッド)。
  closeColumnMenu: () => void;
  openToolPanel: (tab: ToolPanelTab) => void;
  openColumnFilterPopover: (column: GridColumn<T>) => void;
  // 変更(差し込み式 段階 2): 列幅の自動調整の機能が無い構成では undefined(列メニューの項目は出さず、境界の
  //   ダブルクリックは通常のリサイズ開始として扱う)。
  runAutosize: ((columns: GridColumn<T>[]) => Promise<void> | void) | undefined;
  // 追加(1.6.0 の実アプリの点検 G3-04): 列メニューで固定を外した列の置き場所(列のグループの機能が作る。同じグループの中央の
  //   列の隣へ)。省略 = columns の並びのまま。
  placeUnpinnedColumn?: ((columns: GridColumn<T>[], columnKey: string) => GridColumn<T>[]) | null | undefined;
};

export type SortDirection = 'asc' | 'desc';

export type ColumnCommands<T> = {
  update: (args: ColumnCommandsArgs<T>) => void;
  // 列メニュー
  handleColumnMenuPinnedChange: (columnKey: string, nextPinned: GridColumnPinned | undefined) => void;
  handleColumnMenuAutosizeColumn: (columnKey: string) => void;
  handleColumnMenuAutosizeAllColumns: () => void;
  handleColumnMenuOpenChooser: () => void;
  handleColumnMenuOpenSortManager: () => void;
  handleColumnMenuOpenFilter: (column: GridColumn<T>) => void;
  handleColumnMenuOpenFilterManager: () => void;
  handleColumnMenuResetColumns: () => void;
  handleColumnMenuSortChange: (columnKey: string, direction: SortDirection) => void;
  // 追加(段階 2 DU-24): 「この列でグループ化」(階層の一番下に足す)/「グループ化を外す」(すべての階層)。
  handleColumnMenuGroupBy: (columnKey: string) => void;
  handleColumnMenuUngroup: () => void;
  // フィルター管理パネル(クリア系)
  handleFilterManagerClearFilter: (columnKey: string) => void;
  handleFilterManagerClearAll: () => void;
  handleFilterManagerClearGlobal: () => void;
  // 列チューザー
  handleColumnChooserToggleVisibility: (columnKey: string, nextVisible: boolean) => void;
  // 追加(1.6.0 / 列見出しの多段化): 列のタブのグループの見出し。何列かをまとめて表示 / 非表示にします(全部を隠すと表示の列が
  //   無くなるときは、画面の並びで先頭のものを残す)。
  handleColumnChooserToggleColumnsVisibility: (columnKeys: readonly string[], nextVisible: boolean) => void;
  handleColumnChooserShowAll: () => void;
  handleColumnChooserHideAll: () => void;
  handleColumnChooserReorder: (orderedKeys: string[]) => void;
  handleColumnChooserReset: () => void;
  // 並べ替え + 任意 pin 変更の共通 commit(ヘッダー D&D も使う)。
  applyColumnOrderAndPin: (orderedKeys: string[], pinOverride?: Map<string, GridColumnPinned | undefined>) => void;
  // 並び替え管理パネル
  handleSortManagerAddLevel: (columnKey: string, direction: SortDirection) => void;
  handleSortManagerChangeDirection: (index: number, direction: SortDirection) => void;
  handleSortManagerChangeColumn: (index: number, columnKey: string) => void;
  handleSortManagerRemoveLevel: (index: number) => void;
  handleSortManagerClearAll: () => void;
  handleSortManagerMove: (from: number, to: number) => void;
  // 列リサイズ(ヘッダー境界の pointerdown)。ダブルクリック相当なら autosize に振り替え。
  handleColumnResizePointerDown: (column: GridColumn<T>, event: ColumnResizePointerEvent) => void;
  // 追加(1.6.0 / 列見出しの多段化): グループの見出しの右端を引いたとき。中の列の幅の決め方(列のグループの機能の
  //   createColumnGroupResize が作る)を受け取り、幅を今の比のまま変えるドラッグを始めます。
  handleColumnGroupResizePointerDown: (resize: ColumnGroupResizeStart, event: ColumnResizePointerEvent) => void;
  // 列リセット用の初期スナップショット(テスト / 命令的 API 向けの読み取り口)。
  getInitialColumnState: () => Map<string, InitialColumnState> | null;
};

// リサイズハンドルの pointerdown イベント(構造的型。React の合成 PointerEvent をそのまま渡せます)。
export type ColumnResizePointerEvent = {
  timeStamp: number;
  clientX: number;
  preventDefault: () => void;
  stopPropagation: () => void;
};

// リサイズハンドルのダブルクリック判定(時刻差 / 位置差)。native dblclick は preventDefault で抑止され得るため自前判定。
const RESIZE_HANDLE_DOUBLE_CLICK_MS = 300;
const RESIZE_HANDLE_DOUBLE_CLICK_DIST = 4;

export const createColumnCommands = <T,>(): ColumnCommands<T> => {
  let args: ColumnCommandsArgs<T> | null = null;
  let initialColumnState: Map<string, InitialColumnState> | null = null;
  // リサイズハンドルの直近 pointerdown(ダブルクリック autoSize 判定用)。
  let lastResizeHandleDown: { key: string; time: number; x: number } | null = null;

  const requireArgs = (): ColumnCommandsArgs<T> => {
    if (args === null) {
      throw new Error('[SpreadsheetGrid] columnCommands は update 前に呼べません。');
    }
    return args;
  };

  // 列構成変更後の共通後始末(編集停止 / 選択解除 / アクティブセル解除。同一イベント内で自動バッチ)。
  const discardSelectionState = (dispatch: ColumnCommandsArgs<T>['dispatch']) => {
    dispatch(gridActions.stopEdit());
    dispatch(gridActions.clearSelection());
    dispatch(gridActions.activateCell(null));
  };

  // 追加(1.3.0 / Solid 版の品質の段 2 S12-01): 列の並び / 固定 / 表示を変えた後、アクティブセルを列のキーに付いていかせます。
  //   これまでは見出しのドラッグ・列メニューの固定・ツールパネルの非表示でアクティブセルと選択が消え、次の矢印キーが表の
  //   先頭から始まっていました(利用側が columns を渡したときは表示位置に残る)。新しい列(columns)が届いた update で
  //   その列の位置へ移します(隠した列なら同じ位置。1 秒のうちに届かなければ何もしない)。
  let pendingFollow: { columns: GridColumn<T>[]; row: number; col: number; key: string; until: number } | null = null;
  const FOLLOW_MS = 1000;
  const followActiveColumn = (current: ColumnCommandsArgs<T>) => {
    const active = current.getUiState?.().activeCell ?? null;
    const key = active === null ? undefined : current.orderedColumns[active.col]?.key;
    if (active === null || key === undefined) {
      discardSelectionState(current.dispatch);
      return;
    }
    current.dispatch(gridActions.stopEdit());
    selectSingleCell(current.dispatch, active);
    pendingFollow = { columns: current.columns, row: active.row, col: active.col, key, until: Date.now() + FOLLOW_MS };
  };
  const selectSingleCell = (dispatch: ColumnCommandsArgs<T>['dispatch'], cell: CellCoord) => {
    dispatch(gridActions.startSelection(cell));
    dispatch(gridActions.endSelection());
    dispatch(gridActions.activateCell(cell));
  };

  const applySort = (next: GridSortState, dispatch: ColumnCommandsArgs<T>['dispatch']) => {
    dispatch(next.length === 0 ? gridActions.clearSort() : gridActions.setSort(next));
  };

  const handleColumnMenuPinnedChange: ColumnCommands<T>['handleColumnMenuPinnedChange'] = (columnKey, nextPinned) => {
    const { closeColumnMenu, onColumnsChange, columns, columnWidths, placeUnpinnedColumn } = requireArgs();
    closeColumnMenu();
    if (!onColumnsChange) {
      return;
    }
    const targetColumn = columns.find((column) => column.key === columnKey);
    if (!targetColumn) {
      return;
    }
    const currentPinned = targetColumn.pinned ?? undefined;
    if (currentPinned === nextPinned) {
      // 現在値と同じ項目の選択は閉じるだけの no-op。
      return;
    }
    const nextColumns = columns.map((column) => {
      const resolvedWidth = columnWidths[column.key] ?? column.width;
      if (column.key === columnKey) {
        return { ...column, width: resolvedWidth, pinned: nextPinned };
      }
      // 対象外の列も、リサイズ済みなら幅を defs へ書き戻して保全します。
      return resolvedWidth === column.width ? column : { ...column, width: resolvedWidth };
    });
    onColumnsChange(nextPinned === undefined && placeUnpinnedColumn ? placeUnpinnedColumn(nextColumns, columnKey) : nextColumns);
    followActiveColumn(requireArgs());
  };

  // 追加(段階 2 DU-24): 列メニューの「この列でグループ化」。階層は columns の並び順なので、今のグループ元の列より前に
  //   ある列は最後のグループ元の列の直後へ移して、階層の一番下に足します(グループ元の列は表示から外れるので、見た目の
  //   並びが変わるのはグループ化を外した後だけ)。幅の書き戻しと選択の破棄は固定の変更と同じ。
  const handleColumnMenuGroupBy: ColumnCommands<T>['handleColumnMenuGroupBy'] = (columnKey) => {
    const { closeColumnMenu, onColumnsChange, columns, columnWidths, dispatch } = requireArgs();
    closeColumnMenu();
    const targetIndex = columns.findIndex((column) => column.key === columnKey);
    if (!onColumnsChange || targetIndex < 0 || columns[targetIndex].rowGroup === true) {
      return;
    }
    let lastGroupIndex = -1;
    columns.forEach((column, index) => {
      if (column.rowGroup === true) {
        lastGroupIndex = index;
      }
    });
    const nextColumns = columns.map((column) => {
      const resolvedWidth = columnWidths[column.key] ?? column.width;
      if (column.key === columnKey) {
        return { ...column, width: resolvedWidth, rowGroup: true };
      }
      return resolvedWidth === column.width ? column : { ...column, width: resolvedWidth };
    });
    if (lastGroupIndex > targetIndex) {
      const [target] = nextColumns.splice(targetIndex, 1);
      nextColumns.splice(lastGroupIndex, 0, target);
    }
    onColumnsChange(nextColumns);
    discardSelectionState(dispatch);
  };
  // 追加(段階 2 DU-24): 列メニューの「グループ化を外す」。すべてのグループ元の列の rowGroup を false にします(列は元の位置に戻る)。
  const handleColumnMenuUngroup: ColumnCommands<T>['handleColumnMenuUngroup'] = () => {
    const { closeColumnMenu, onColumnsChange, columns, columnWidths, dispatch } = requireArgs();
    closeColumnMenu();
    if (!onColumnsChange || !columns.some((column) => column.rowGroup === true)) {
      return;
    }
    onColumnsChange(
      columns.map((column) => {
        const resolvedWidth = columnWidths[column.key] ?? column.width;
        if (column.rowGroup === true) {
          return { ...column, width: resolvedWidth, rowGroup: false };
        }
        return resolvedWidth === column.width ? column : { ...column, width: resolvedWidth };
      }),
    );
    discardSelectionState(dispatch);
  };

  // 幅は内部 state(columnWidths)管理のため onColumnsChange 不要。計測は時間分割ランナーへ委譲(単一経路)。
  const handleColumnMenuAutosizeColumn: ColumnCommands<T>['handleColumnMenuAutosizeColumn'] = (columnKey) => {
    const { closeColumnMenu, visibleColumns, runAutosize } = requireArgs();
    closeColumnMenu();
    const targetColumn = visibleColumns.find((column) => column.key === columnKey);
    if (!targetColumn) {
      return;
    }
    void runAutosize?.([targetColumn]);
  };
  const handleColumnMenuAutosizeAllColumns = () => {
    const { closeColumnMenu, visibleColumns, runAutosize } = requireArgs();
    closeColumnMenu();
    void runAutosize?.(visibleColumns);
  };

  // 統合ツールパネルの各タブを開きます(メニューを閉じてから。既に開いていればタブ切替のみ)。
  const handleColumnMenuOpenChooser = () => {
    const { closeColumnMenu, openToolPanel } = requireArgs();
    closeColumnMenu();
    openToolPanel('columns');
  };
  const handleColumnMenuOpenSortManager = () => {
    const { closeColumnMenu, openToolPanel } = requireArgs();
    closeColumnMenu();
    openToolPanel('sort');
  };
  const handleColumnMenuOpenFilterManager = () => {
    const { closeColumnMenu, openToolPanel } = requireArgs();
    closeColumnMenu();
    openToolPanel('filter');
  };
  // openColumnFilterPopover は anchor を列ヘッダーセルから解決するため、起点ボタンが無くても column だけで開けます。
  const handleColumnMenuOpenFilter: ColumnCommands<T>['handleColumnMenuOpenFilter'] = (column) => {
    const { closeColumnMenu, openColumnFilterPopover } = requireArgs();
    closeColumnMenu();
    openColumnFilterPopover(column);
  };

  // パネルの ×(単一クリア)/ すべてクリア / グローバル解除。すべてクリアはグローバルフィルターを保全したまま
  //   columnFilters だけを空にします(setAllFilters のフル置換を 1 dispatch で)。
  const handleFilterManagerClearFilter: ColumnCommands<T>['handleFilterManagerClearFilter'] = (columnKey) => {
    requireArgs().dispatch(gridActions.clearColumnFilter(columnKey));
  };
  const handleFilterManagerClearAll = () => {
    const { dispatch, globalFilterText } = requireArgs();
    dispatch(gridActions.setAllFilters({ globalText: globalFilterText, columnFilters: {} }));
  };
  const handleFilterManagerClearGlobal = () => {
    requireArgs().dispatch(gridActions.setGlobalFilter(''));
  };

  // 列チューザー: 1 列の表示 / 非表示トグル(最後の 1 列は非表示にできない = 二重ガード)。
  const handleColumnChooserToggleVisibility: ColumnCommands<T>['handleColumnChooserToggleVisibility'] = (
    columnKey,
    nextVisible,
  ) => {
    const { onColumnsChange, columns, columnWidths } = requireArgs();
    if (!onColumnsChange) {
      return;
    }
    const targetColumn = columns.find((column) => column.key === columnKey);
    if (!targetColumn) {
      return;
    }
    const currentVisible = targetColumn.visible !== false;
    if (currentVisible === nextVisible) {
      return;
    }
    if (!nextVisible) {
      const visibleCount = columns.filter((column) => column.visible !== false).length;
      if (visibleCount <= 1) {
        return;
      }
    }
    const nextColumns = columns.map((column) => {
      const resolvedWidth = columnWidths[column.key] ?? column.width;
      if (column.key === columnKey) {
        return { ...column, width: resolvedWidth, visible: nextVisible };
      }
      return resolvedWidth === column.width ? column : { ...column, width: resolvedWidth };
    });
    onColumnsChange(nextColumns);
    followActiveColumn(requireArgs());
  };

  const handleColumnChooserToggleColumnsVisibility: ColumnCommands<T>['handleColumnChooserToggleColumnsVisibility'] = (
    columnKeys,
    nextVisible,
  ) => {
    const { onColumnsChange, columns, orderedColumns, columnWidths } = requireArgs();
    if (!onColumnsChange) {
      return;
    }
    const targets = new Set(
      columnKeys.filter((key) => columns.some((column) => column.key === key && (column.visible !== false) !== nextVisible)),
    );
    if (targets.size === 0) {
      return;
    }
    if (!nextVisible && !columns.some((column) => column.visible !== false && !targets.has(column.key))) {
      // 表示の列が無くなるので、画面の並びで先頭のもの(無ければ定義の順で先頭)を残します。
      const keepKey = orderedColumns.find((column) => targets.has(column.key))?.key ?? columnKeys.find((key) => targets.has(key));
      if (keepKey !== undefined) targets.delete(keepKey);
      if (targets.size === 0) {
        return;
      }
    }
    const nextColumns = columns.map((column) => {
      const resolvedWidth = columnWidths[column.key] ?? column.width;
      if (targets.has(column.key)) {
        return { ...column, width: resolvedWidth, visible: nextVisible };
      }
      return resolvedWidth === column.width ? column : { ...column, width: resolvedWidth };
    });
    onColumnsChange(nextColumns);
    followActiveColumn(requireArgs());
  };

  // 全選択(= すべて表示)。非表示列がなければ no-op。
  const handleColumnChooserShowAll = () => {
    const { onColumnsChange, columns, columnWidths } = requireArgs();
    if (!onColumnsChange) {
      return;
    }
    if (!columns.some((column) => column.visible === false)) {
      return;
    }
    const nextColumns = columns.map((column) => {
      const resolvedWidth = columnWidths[column.key] ?? column.width;
      const needsWidth = resolvedWidth !== column.width;
      const needsShow = column.visible === false;
      if (!needsWidth && !needsShow) {
        return column;
      }
      return needsShow ? { ...column, width: resolvedWidth, visible: true } : { ...column, width: resolvedWidth };
    });
    onColumnsChange(nextColumns);
    followActiveColumn(requireArgs());
  };

  // 全解除(視覚順先頭の 1 列だけ残して非表示)。keep 列 = 画面最左の「consumer の」表示列。
  // 変更(audit B-02): orderedColumns[0] が合成列(行ドラッグハンドル / 展開トグル / 自動グループ列)の
  //   ときは consumer の columns にそのキーが無く、全列が非表示になっていた(「最後の 1 列は残す」契約の
  //   破れ)。consumer の columns に存在する最初の視覚順列を keep にする。
  const handleColumnChooserHideAll = () => {
    const { onColumnsChange, columns, orderedColumns, columnWidths } = requireArgs();
    if (!onColumnsChange) {
      return;
    }
    const keepKey = orderedColumns.find((ordered) =>
      columns.some((column) => column.key === ordered.key),
    )?.key;
    if (keepKey === undefined) {
      return;
    }
    if (!columns.some((column) => column.visible !== false && column.key !== keepKey)) {
      return;
    }
    const nextColumns = columns.map((column) => {
      const resolvedWidth = columnWidths[column.key] ?? column.width;
      const needsWidth = resolvedWidth !== column.width;
      const needsHide = column.visible !== false && column.key !== keepKey;
      if (!needsWidth && !needsHide) {
        return column;
      }
      return needsHide ? { ...column, width: resolvedWidth, visible: false } : { ...column, width: resolvedWidth };
    });
    onColumnsChange(nextColumns);
    followActiveColumn(requireArgs());
  };

  // 並べ替え + 任意の pin 変更の共通 commit(13-B3-2)。
  //   - orderedKeys は「全列キーの permutation」。長さ・集合が columns と一致しなければ no-op。
  //   - pinOverride: 列キー → 'left'|'right'|undefined。指定列だけ pinned を上書き(ヘッダー D&D 用)。
  //   - 全列について解決済み幅を defs へ書き戻し、reorderColumnsByPane で pane 連結正規化(冪等)。
  //   - 正規化結果が現在の columns と「順序・幅・pinned」すべて一致なら no-op。
  const applyColumnOrderAndPin: ColumnCommands<T>['applyColumnOrderAndPin'] = (orderedKeys, pinOverride) => {
    const { onColumnsChange, columns, columnWidths } = requireArgs();
    if (!onColumnsChange) {
      return;
    }
    if (orderedKeys.length !== columns.length) {
      return;
    }
    const byKey = new Map(columns.map((column) => [column.key, column]));
    if (!orderedKeys.every((key) => byKey.has(key))) {
      return;
    }
    const reordered = orderedKeys.map((key) => {
      const column = byKey.get(key)!;
      const resolvedWidth = columnWidths[column.key] ?? column.width;
      const nextPinned = pinOverride?.has(key) ? pinOverride.get(key) : column.pinned;
      const widthChanged = resolvedWidth !== column.width;
      const pinnedChanged = (column.pinned ?? undefined) !== (nextPinned ?? undefined);
      return widthChanged || pinnedChanged ? { ...column, width: resolvedWidth, pinned: nextPinned } : column;
    });
    // 変更(1.2.0 の見直し QG-3): グループ元の列どうしの順(グループ化の階層)は変えません(届いた順はペインごとに並べ直して
    //   あるので、ペインをまたいだ階層は元の columns から戻す。1.2.0 の確かめ直し H)。
    const normalized = reorderColumnsByPaneKeepingGroupOrder(keepGroupColumnOrder(columns, reordered));
    const isNoOp =
      normalized.length === columns.length &&
      normalized.every((column, index) => {
        const prev = columns[index];
        return (
          !!prev &&
          prev.key === column.key &&
          prev.width === column.width &&
          (prev.pinned ?? undefined) === (column.pinned ?? undefined)
        );
      });
    if (isNoOp) {
      return;
    }
    onColumnsChange(normalized);
    followActiveColumn(requireArgs());
  };
  const handleColumnChooserReorder: ColumnCommands<T>['handleColumnChooserReorder'] = (orderedKeys) => {
    applyColumnOrderAndPin(orderedKeys);
  };

  // 列リセット(幅 / 固定 / 表示 / 並び順を初回マウント時の状態へ)。すべて初期状態のままなら no-op。
  const handleColumnChooserReset = () => {
    const { onColumnsChange, columns, columnWidths, dispatch } = requireArgs();
    if (!onColumnsChange || !initialColumnState) {
      return;
    }
    const nextColumns = buildResetColumns(columns, initialColumnState, columnWidths);
    if (nextColumns === null) {
      return;
    }
    onColumnsChange(nextColumns);
    // 変更(監査 RD-5 / M-03): 列幅 state は columns の参照変化では消えなくなったため、リセットでは
    //   手動幅のエントリを明示的に捨てます(初期幅は nextColumns の column.width が担う)。
    dispatch(gridActions.resetColumnWidths({}));
    followActiveColumn(requireArgs());
  };
  // 列メニュー root の「列のリセット」: 先にメニューを閉じてから同じ本体を呼びます(パネル側は閉じない)。
  const handleColumnMenuResetColumns = () => {
    requireArgs().closeColumnMenu();
    handleColumnChooserReset();
  };

  // メニューの「昇順/降順で並び替え」: 現在と同じ方向を再選択したら解除。単一置換(additive=false)。
  const handleColumnMenuSortChange: ColumnCommands<T>['handleColumnMenuSortChange'] = (columnKey, direction) => {
    const { closeColumnMenu, enableSorting, sort, dispatch } = requireArgs();
    closeColumnMenu();
    if (!enableSorting) {
      return;
    }
    applySort(nextSortEntries(sort, columnKey, direction, false), dispatch);
  };

  // 並び替え管理パネル(ライブ編集。パネルは開いたまま)。
  const handleSortManagerAddLevel: ColumnCommands<T>['handleSortManagerAddLevel'] = (columnKey, direction) => {
    const { enableSorting, sort, dispatch } = requireArgs();
    if (!enableSorting) {
      return;
    }
    dispatch(gridActions.setSort(addSortEntry(sort, columnKey, direction)));
  };
  const handleSortManagerChangeDirection: ColumnCommands<T>['handleSortManagerChangeDirection'] = (index, direction) => {
    const { enableSorting, sort, dispatch } = requireArgs();
    if (!enableSorting) {
      return;
    }
    dispatch(gridActions.setSort(setSortEntryDirection(sort, index, direction)));
  };
  const handleSortManagerChangeColumn: ColumnCommands<T>['handleSortManagerChangeColumn'] = (index, columnKey) => {
    const { enableSorting, sort, dispatch } = requireArgs();
    if (!enableSorting) {
      return;
    }
    dispatch(gridActions.setSort(setSortEntryColumn(sort, index, columnKey)));
  };
  const handleSortManagerRemoveLevel: ColumnCommands<T>['handleSortManagerRemoveLevel'] = (index) => {
    const { enableSorting, sort, dispatch } = requireArgs();
    if (!enableSorting) {
      return;
    }
    applySort(removeSortEntryAt(sort, index), dispatch);
  };
  const handleSortManagerClearAll = () => {
    const { enableSorting, dispatch } = requireArgs();
    if (!enableSorting) {
      return;
    }
    dispatch(gridActions.clearSort());
  };
  const handleSortManagerMove: ColumnCommands<T>['handleSortManagerMove'] = (from, to) => {
    const { enableSorting, sort, dispatch } = requireArgs();
    if (!enableSorting) {
      return;
    }
    dispatch(gridActions.setSort(moveSortEntry(sort, from, to)));
  };

  // 列リサイズ開始(11-B5: 参照安定。開始幅は pointerdown 時点の最新解決済み幅)。
  //   ダブルクリック(直近 pointerdown との時刻差 < 300ms + 位置差 < 4px)はリサイズを開始せず、その列を内容幅へ
  //   autoSize します(AG Grid の境界ダブルクリック相当。境界が動けば位置差で弾くため再ドラッグを誤検知しない)。
  const handleColumnResizePointerDown: ColumnCommands<T>['handleColumnResizePointerDown'] = (column, event) => {
    event.preventDefault();
    event.stopPropagation();
    const { columnWidths, dispatch, runAutosize } = requireArgs();
    const now = event.timeStamp;
    const last = lastResizeHandleDown;
    if (
      runAutosize &&
      last &&
      last.key === column.key &&
      now - last.time < RESIZE_HANDLE_DOUBLE_CLICK_MS &&
      Math.abs(event.clientX - last.x) < RESIZE_HANDLE_DOUBLE_CLICK_DIST
    ) {
      lastResizeHandleDown = null;
      void runAutosize([column]);
      return;
    }
    lastResizeHandleDown = { key: column.key, time: now, x: event.clientX };
    dispatch(
      gridActions.startColumnResize(
        column.key,
        event.clientX,
        columnWidths[column.key] ?? column.width,
        column.minWidth ?? 60,
        // maxWidth 未指定列は上限なし(reducer で Number.POSITIVE_INFINITY)。
        column.maxWidth,
      ),
    );
  };

  const handleColumnGroupResizePointerDown: ColumnCommands<T>['handleColumnGroupResizePointerDown'] = (resize, event) => {
    event.preventDefault();
    event.stopPropagation();
    lastResizeHandleDown = null;
    requireArgs().dispatch({ type: 'column/resizeStart', startX: event.clientX, ...resize });
  };

  return {
    update: (next) => {
      args = next;
      // 追加(1.3.0 / S12-01): 列を変えた後の新しい列が届いたら、アクティブセルをその列の位置へ(隠した列なら同じ位置)。
      //   修正(1.3.0 の別視点のレビュー): 列をインラインで渡す利用側は描くたびに新しい配列が届くので、その列がまだ同じ位置に
      //   ある間は期限まで待ちます(最初に届いた並びの変わらない配列で待つのをやめ、後から届く新しい並びに付いていかなかった)。
      //   待つ間に利用者がアクティブセルを動かしたら、もう動かしません。
      if (pendingFollow !== null && next.columns !== pendingFollow.columns) {
        const follow = pendingFollow;
        const active = next.getUiState?.().activeCell ?? null;
        // 隠して列が減ったときは、表の詰め(B-05)が先に右端へ寄せていることがある(それは動かしたことにしない)。
        const clamped = Math.min(follow.col, next.orderedColumns.length - 1);
        const moved = active === null || active.row !== follow.row || (active.col !== follow.col && active.col !== clamped);
        if (Date.now() > follow.until || moved) {
          pendingFollow = null;
        } else if (next.orderedColumns[follow.col]?.key === follow.key) {
          pendingFollow = { ...follow, columns: next.columns };
        } else {
          pendingFollow = null;
          const index = next.orderedColumns.findIndex((column) => column.key === follow.key);
          const col = index >= 0 ? index : Math.min(follow.col, next.orderedColumns.length - 1);
          if (col >= 0 && col !== follow.col) {
            selectSingleCell(next.dispatch, { row: follow.row, col });
          }
        }
      }
      // 修正(audit B-06): 列が 1 本以上届いた最初の update で初期状態を取ります(columns を非同期に流し込む利用側で
      //   初回の [] を初期状態にすると、どの列もリセット対象外になり「列のリセット」が効かなかった)。
      if (initialColumnState === null && next.columns.length > 0) {
        initialColumnState = new Map(
          next.columns.map((column) => [
            column.key,
            { width: column.width, pinned: column.pinned, visible: column.visible, rowGroup: column.rowGroup },
          ]),
        );
      }
    },
    handleColumnMenuPinnedChange,
    handleColumnMenuAutosizeColumn,
    handleColumnMenuAutosizeAllColumns,
    handleColumnMenuOpenChooser,
    handleColumnMenuOpenSortManager,
    handleColumnMenuOpenFilter,
    handleColumnMenuOpenFilterManager,
    handleColumnMenuResetColumns,
    handleColumnMenuSortChange,
    handleColumnMenuGroupBy,
    handleColumnMenuUngroup,
    handleFilterManagerClearFilter,
    handleFilterManagerClearAll,
    handleFilterManagerClearGlobal,
    handleColumnChooserToggleVisibility,
    handleColumnChooserToggleColumnsVisibility,
    handleColumnChooserShowAll,
    handleColumnChooserHideAll,
    handleColumnChooserReorder,
    handleColumnChooserReset,
    applyColumnOrderAndPin,
    handleSortManagerAddLevel,
    handleSortManagerChangeDirection,
    handleSortManagerChangeColumn,
    handleSortManagerRemoveLevel,
    handleSortManagerClearAll,
    handleSortManagerMove,
    handleColumnResizePointerDown,
    handleColumnGroupResizePointerDown,
    getInitialColumnState: () => initialColumnState,
  };
};