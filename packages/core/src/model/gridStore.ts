// 追加(非依存化 ④-1): UI 状態の外部 store です(React 非依存)。
//   既存の純粋 reducer(gridUiReducer)をそのまま包み、getState / dispatch / subscribe の 3 つだけを
//   提供します。React 側は hooks/useGridStore(useSyncExternalStore)で購読し、従来の useReducer と
//   同じ [uiState, dispatch] を得ます(挙動不変)。
//   - dispatch は同期で reducer を適用し、参照が変わったときだけ購読者へ通知します(reducer の
//     no-op = 同一参照は通知しない。useReducer の bail-out と同じ)。
//   - 将来のコントローラ(非依存化 ③)は React state を読めないため、この store の getState を
//     直接読みます(latest-ref イディオムの置き換え先)。Solid 版は subscribe から signal を作るだけで
//     同じ store を共用できます。
import type { GridUiAction } from './gridActions';
import type { CellCoord, GridRowKey, GridUiState, GridSelection } from './gridTypes.unbound';
import { gridUiReducer } from './gridReducer';

export type GridStoreListener = () => void;

// 追加(非依存化 ④-2): reducer 管轄外の「一時状態(view スライス)」です。ビューポート計測
//   (scroll / resize リスナーが書く)とホバー(ポインタ系が書く)で、旧 SpreadsheetGrid の
//   useState 6 個に対応します。公開 API(getState / applyState の GridState)には含みません。
export type GridViewState = {
  // スクロールコンテナの物理 scrollTop / clientWidth / clientHeight(0 = 未計測)。
  scrollTop: number;
  viewportWidth: number;
  viewportHeight: number;
  // ポインタ由来のホバー行 / 列(view index。null = なし)とコーナーセルのホバー。
  hoveredRowIndex: number | null;
  hoveredColumnIndex: number | null;
  isCornerHovered: boolean;
  // 追加(motion-4 / M-3): 直近のコピー範囲(コピー時の選択 + そのときのビュー形状)。Excel の「動く点線」の
  //   描画元で、編集開始(edit/start)と Esc(selection/clear)で消えます(dispatch 内で解除)。ビュー形状が変わった
  //   (ソート / フィルター / グループ開閉 / 行数 / 列)ときは描画側が view の参照比較で無視します。
  copiedRange: GridCopiedRange | null;
  // 追加(作り直しの確認 N-1): セルの編集を始めるときのエディタの初期値です(旧 GridShell の useState)。
  //   編集中のセル(edit/start)と同じ store に置き、同じ描画で読まれるようにします。React の state のままだと、
  //   イベントの外(タイマー / await の後 / startTransition の中)から startEditing() を呼んだとき、store の更新
  //   (同期で描く)が先に描かれ、エディタが 1 つ前の初期値で開いていました(React 18 ではイベントの外で常に起きた)。
  //   省略可にしているのは、利用側が自分で組んだ GridViewState を createGridStore に渡していても型が壊れないため。
  editorInitialValue?: string;
  // 追加(1.5.0 の後): 縮めたスクロールの物理ボディ高さの上限(未設定 = MAX_BODY_PX)。スクロールコンテナを付けたときに
  //   scrollSyncController がブラウザに合わせて書きます(Firefox だけ FIREFOX_MAX_BODY_PX。utils/browserLimits)。
  //   省略可なのは editorInitialValue と同じ理由。
  maxBodyPx?: number;
  // 追加(1.10.0 / 入力行): 入力行の下書き(engine/newRowController が書く)。base = createRow で作った行(入力行で初めて
  //   編集したときに 1 回だけ作り、何も書かずに閉じても使い回す)、draft = 値を書いた後の行(あれば「下書き」)。
  //   省略可なのは editorInitialValue と同じ理由。
  newRowDraft?: GridNewRowDraft | null;
  // 追加(1.13.0 / 差分の表示): goToNextChange / goToPrevChange(下部バーの ▲ ▼)で回った削除の行のキー(削除の行には
  //   アクティブセルを置けないので、行に印を付けて見せる)。アクティブセルが動いたら消す(シェル)。省略可なのは上と同じ理由。
  changeNavRowKey?: GridRowKey | null;
  // 追加(1.13.0 のレビュー DB-7): 印を付けたときのアクティブセル(これと違うアクティブセルになったら消す。1 つのタスクで続けて
  //   回ると、前の回でアクティブセルが動いた描画で、後の回で付けた印を消していた)。
  changeNavActiveCell?: CellCoord | null;
  // 追加(1.13.0 の実アプリでの点検 RD4-02): ▲ ▼ で回った先の読み上げの文字(aria-live。同じ文字が続くときは後ろに空白を足して
  //   読み直させる)。シェルが書く。
  changeNavAnnouncement?: string;
};

// 追加(1.10.0 / 入力行): 入力行の下書き。
export type GridNewRowDraft = {
  base: unknown;
  draft: unknown;
};

// 追加(motion-4 / M-3): コピー範囲。view はコピー時点のビュー形状を参照で控えたもの(描画側が現在値と比較)。
export type GridCopiedRange = {
  selection: NonNullable<GridSelection>;
  view: GridCopiedRangeView;
  // 追加(1.10.0 / Excel のキー): 切り取り(Ctrl / ⌘ + X)のとき、元のセルの控え。このグリッドへ同じ文字を貼ったときに元のセルを
  //   空にします(controllers/clipboardController)。コピーと readOnly の表の切り取りは無し。
  cut?: GridCutSource | undefined;
  // 追加(1.19.0 / 複数の範囲): 複数の範囲をつないでコピーしたときのすべての範囲(足した順。最後が selection)。点線を範囲ごとに
  //   描きます(切り取りは複数の範囲ではできないので cut と一緒には無い)。
  ranges?: readonly NonNullable<GridSelection>[] | undefined;
};
export type GridCopiedRangeView = {
  sort: unknown;
  filters: unknown;
  collapsedGroupKeys: unknown;
  viewRowCount: number;
  columns: unknown;
  // 追加(1.15.0 の実アプリの点検 PG1-02 / PG1-03): ページ送りの今のページの先頭の行(通し番号。ページ送りが無ければ 0)。
  //   ほかのページへ替えたら点線を描かず、切り取りもふつうの貼り付けにします(ページの中の番号で控えているので、同じ位置の
  //   別の行に点線が出ていた)。
  pageStart?: number | undefined;
};
// 追加(1.10.0 / Excel のキー): 切り取った元。範囲はビューの座標(両端を含む)で、行と列はキーでも控えます(貼るときに同じ行と
//   列のままかを確かめる)。text はクリップボードへ入れた文字です。
export type GridCutSource = {
  text: string;
  startRow: number;
  endRow: number;
  startCol: number;
  endCol: number;
  rowKeys: readonly (GridRowKey | undefined)[];
  columnKeys: readonly string[];
};

// 追加(1.10.0 / Excel のキー): コピー範囲が今の見え方のままか(動く点線を描くか・切り取りが生きているかの判定。React 版・
//   Solid 版で共通)。コピーした時点の見え方(ソート / フィルター / グループの開閉 / 行数 / 列)と今を参照で比べます。
export const isCopiedRangeCurrent = (copied: GridCopiedRange, view: GridCopiedRangeView): boolean =>
  copied.view.sort === view.sort &&
  copied.view.filters === view.filters &&
  copied.view.collapsedGroupKeys === view.collapsedGroupKeys &&
  copied.view.viewRowCount === view.viewRowCount &&
  copied.view.columns === view.columns &&
  (copied.view.pageStart ?? 0) === (view.pageStart ?? 0);

export const createInitialGridViewState = (): GridViewState => ({
  scrollTop: 0,
  viewportWidth: 0,
  viewportHeight: 0,
  hoveredRowIndex: null,
  hoveredColumnIndex: null,
  isCornerHovered: false,
  copiedRange: null,
  editorInitialValue: '',
});

// 値または「前の値から次の値を作る関数」(React の SetStateAction と同形。React 非依存)。
export type Updater<T> = T | ((prev: T) => T);

export const resolveUpdater = <T,>(updater: Updater<T>, prev: T): T =>
  typeof updater === 'function' ? (updater as (prev: T) => T)(prev) : updater;

// view スライスの部分更新(値、または「現在の view 全体」から部分更新を作る関数)。
export type GridViewStatePatch =
  | Partial<GridViewState>
  | ((prev: GridViewState) => Partial<GridViewState>);

export type GridStore = {
  getState: () => GridUiState;
  dispatch: (action: GridUiAction) => void;
  // 追加(④-2): view スライス。setViewState は部分更新(値 or 関数)で、いずれかのフィールドが
  //   変わったときだけ新しいオブジェクトを作って通知します(全フィールド同値なら何もしない)。
  getViewState: () => GridViewState;
  setViewState: (patch: GridViewStatePatch) => void;
  subscribe: (listener: GridStoreListener) => () => void;
};

export type GridUiReducer = (
  state: GridUiState,
  action: GridUiAction,
) => GridUiState;

export const createGridStore = (
  initialState: GridUiState,
  reducer: GridUiReducer = gridUiReducer,
  initialViewState: GridViewState = createInitialGridViewState(),
): GridStore => {
  let state = initialState;
  let viewState = initialViewState;
  const listeners = new Set<GridStoreListener>();

  const notify = () => {
    // 通知中の unsubscribe / subscribe に耐えるよう、配列へ写してから呼びます。
    for (const listener of Array.from(listeners)) {
      listener();
    }
  };

  const getState = () => state;

  // 追加(motion-4 / M-3): コピー範囲は編集開始と Esc で消えます(UI アクションと view スライスをまたぐ唯一の規則。
  //   reducer の no-op(選択なしでの Esc)でも解除するため、reducer の前に判定します)。
  const clearsCopiedRange = (action: GridUiAction): boolean =>
    action.type === 'edit/start' || action.type === 'selection/clear';

  const dispatch = (action: GridUiAction) => {
    let changed = false;
    if (viewState.copiedRange !== null && clearsCopiedRange(action)) {
      viewState = { ...viewState, copiedRange: null };
      changed = true;
    }
    const next = reducer(state, action);
    if (!Object.is(next, state)) {
      state = next;
      changed = true;
    }
    if (changed) {
      notify();
    }
  };

  const getViewState = () => viewState;

  const setViewState = (patch: GridViewStatePatch) => {
    const resolved = typeof patch === 'function' ? patch(viewState) : patch;
    let changed = false;
    for (const key of Object.keys(resolved) as Array<keyof GridViewState>) {
      if (!Object.is(resolved[key], viewState[key])) {
        changed = true;
        break;
      }
    }
    if (!changed) {
      return;
    }
    viewState = { ...viewState, ...resolved };
    notify();
  };

  const subscribe = (listener: GridStoreListener) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  return { getState, dispatch, getViewState, setViewState, subscribe };
};