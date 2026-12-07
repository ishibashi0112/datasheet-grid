// 追加(非依存化 ③-16): 列フィルターポップオーバーの開閉・ドラフト・配置・フォーカスのコントローラです
//   (React 非依存。旧 hooks/useFilterPopoverController の本体を移設)。
//   - open(column): フォーカスを外し、グリッド root 内のヘッダーセル([data-ssg-col-key])をアンカーに
//     解決し、列の filterType('auto' は resolveColumnFilterType で解決)と現在のフィルター値から
//     ドラフト(テキスト / number / textSet / dateSet 条件)を初期化して開きます。
//   - 配置は logic/filterPopoverLayout の純関数。高さはパネル実測(ResizeObserver)があればそれ、無ければ
//     種別ごとの見積もり。resize / scroll(capture)で再配置します。
//   - 開いた直後(および配置が変わったとき)は二重 rAF で入力欄へフォーカスします(select は select 要素、
//     それ以外はテキスト入力の末尾へ)。
//   - 外側 pointerdown で閉じます(パネル内と data-ssg-filter-keep-open 配下は除外。Escape はここでは
//     扱いません = 旧実装どおり。ツールパネル側の suppressEscape 経由で閉じます)。
//   - update(args) はレンダー後に毎回呼ばれる前提で、ResizeObserver の接続 / フォーカス予約は update で
//     「開いていてパネル要素があるか」「フォーカス条件(列 / 配置)が変わったか」を見て行います(旧 effect 相当)。
//     フォーカスの予約はパネルが描画されてから行います(部品の遅延読み込み中に開かれても、描画後に予約)。
import type {
  ColumnFilterUiType,
  ColumnFilterValue,
  GridColumn,
} from '../model/gridTypes.unbound';
import {
  columnFilterValueToDraftText,
  isDateSetColumnFilterValue,
  isNumberColumnFilterValue,
  isNumberSetColumnFilterValue,
  isTextSetColumnFilterValue,
} from '../logic/filtering';
import {
  numberFilterValueToConditionDraft,
  parsedNumberFilterToConditionDraft,
  type NumberFilterConditionDraft,
} from '../logic/numberFilterCondition';
import {
  parsedTextFilterToConditionDraft,
  type TextFilterConditionDraft,
} from '../logic/textFilterCondition';
import {
  parsedDateFilterToConditionDraft,
  type DateFilterConditionDraft,
} from '../logic/dateFilterCondition';
import { usesTextFilterOperators } from '../logic/columnFilterConditions';
import {
  readSecondConditionDraft,
  textLikeValueToConditionDraft,
  type FilterSecondConditionDraft,
} from '../logic/filterConditionDrafts';
import { computeFilterPopoverPlacement } from '../logic/filterPopoverLayout';
import { isFilterPopoverOutsideTarget } from '../logic/filterPopoverOutsideClick';
import { isInsideDetailCardOf } from '../logic/detailRow';
import { createValueStore } from '../logic/valueStore';
import {
  blurForPopover,
  captureHeaderFilterOpener,
  createPopoverWindowBindings,
  isInsideGridRoot,
  restoreGridFocus,
  restoreHeaderFilterFocus,
  type ReadonlyElementRef,
} from './popoverSupport';

export type HeaderFilterPopoverState = {
  columnKey: string;
  filterType: ColumnFilterUiType;
  draftValue: string;
  numberDraft: NumberFilterConditionDraft | null;
  // textSet と、条件の選択を出す text / date の列(filterConditions: 2 か、記述子が「含む」以外の条件か 2 つ目を持つ)。
  textDraft: TextFilterConditionDraft | null;
  dateDraft: DateFilterConditionDraft | null;
  // 追加(1.17.0 / 2 つの条件): 列に置ける条件の数と、2 つ目の条件の下書き(null = 2 つ目の行を出さない)。
  filterConditions: 1 | 2;
  second: FilterSecondConditionDraft | null;
};

export type FilterPopoverLayout = {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
};

export type FilterPopoverSnapshot = {
  state: HeaderFilterPopoverState | null;
  layout: FilterPopoverLayout | null;
};

export type FilterPopoverControllerArgs<T> = {
  visibleColumns: GridColumn<T>[];
  columnFilterValues: Record<string, ColumnFilterValue>;
  enableColumnFilter: boolean;
  gridRootRef: ReadonlyElementRef;
  resolveColumnFilterType?: (column: GridColumn<T>) => ColumnFilterUiType;
  // 追加(段階 2 DU-11): ポップオーバーを出す見出しの列 key(既定は開く列そのもの)。行グルーピング中のグループ元の列は
  //   表示から外れているので、自動グループ列の見出しの下に出します。
  resolveAnchorColumnKey?: (columnKey: string) => string;
  // 追加(1.17.0 / 2 つの条件): 列に置ける条件の数(既定 1。core logic/columnFilterConditions の resolveColumnFilterConditions)。
  resolveFilterConditions?: ((column: GridColumn<T>, filterType: ColumnFilterUiType) => 1 | 2) | undefined;
};

export type FilterPopoverController<T> = {
  update: (args: FilterPopoverControllerArgs<T>) => void;
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => FilterPopoverSnapshot;
  panelRef: { current: HTMLDivElement | null };
  textInputRef: { current: HTMLInputElement | null };
  selectRef: { current: HTMLSelectElement | null };
  open: (column: GridColumn<T>) => void;
  // 変更(1.17.0 の実アプリの点検 HF2-01): restoreFocus 'none' はフォーカスを戻さない(見出しのフィルター欄を押して閉じたとき)。
  //   省略や文字列以外(イベントの引数)は今までどおり開いた所へ戻す。
  close: (restoreFocus?: 'opener' | 'grid' | 'none') => void;
  updateDraft: (value: string) => void;
  updateNumberDraft: (draft: NumberFilterConditionDraft) => void;
  updateTextDraft: (draft: TextFilterConditionDraft) => void;
  updateDateDraft: (draft: DateFilterConditionDraft) => void;
  // 追加(1.17.0 / 2 つの条件): 2 つ目の条件の下書き(null = 2 つ目の行を消す)。
  updateSecondDraft: (second: FilterSecondConditionDraft | null) => void;
  // 追加(1.17.0 / 2 つの条件): 1 つ目と 2 つ目の下書きをまとめて替える(1 つ目を消して 2 つ目を上げるとき)。
  patchDrafts: (patch: Partial<Pick<HeaderFilterPopoverState, 'numberDraft' | 'textDraft' | 'dateDraft' | 'second'>>) => void;
  dispose: () => void;
};

const POPUP_WIDTH = 240;
const VIEWPORT_MARGIN = 8;
const OFFSET_Y = 8;
// パネル実測前の見積もり高さ(通常 / set / 複合)。
const ESTIMATED_POPUP_HEIGHT = 230;
const ESTIMATED_SET_POPUP_HEIGHT = 340;
const ESTIMATED_COMBO_POPUP_HEIGHT = 480;

// 開いている列(filterType は開いたときに解決した種別で上書き)。純関数(アダプタの useMemo と共用)。
export const resolveOpenedFilterColumn = <T,>(
  visibleColumns: GridColumn<T>[],
  state: HeaderFilterPopoverState | null,
): GridColumn<T> | null => {
  if (!state) {
    return null;
  }
  const column = visibleColumns.find((candidate) => candidate.key === state.columnKey) ?? null;
  if (!column || column.filterType === state.filterType) {
    return column;
  }
  return { ...column, filterType: state.filterType };
};

// 追加(1.0.2 / L-10): 主な入力がタッチ(指)の端末か。matchMedia の無い環境(古い jsdom など)では false。
const isCoarsePointer = (): boolean =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;

export const createFilterPopoverController = <T,>(): FilterPopoverController<T> => {
  let args: FilterPopoverControllerArgs<T> | null = null;
  const store = createValueStore<FilterPopoverSnapshot>({ state: null, layout: null });
  const panelRef: { current: HTMLDivElement | null } = { current: null };
  const textInputRef: { current: HTMLInputElement | null } = { current: null };
  const selectRef: { current: HTMLSelectElement | null } = { current: null };
  let anchorElement: HTMLElement | null = null;
  // 追加(1.17.0 / レビュー B-5): 見出しのフィルター欄から開いたときのその列のキー(閉じたら欄へフォーカスを戻す)。
  let openerFieldKey: string | null = null;
  let measuredHeight: number | null = null;
  let resizeObserver: ResizeObserver | null = null;
  let observedPanel: HTMLDivElement | null = null;
  let focusFrame1: number | null = null;
  let focusFrame2: number | null = null;
  // フォーカス予約の条件キー(旧 effect deps: openedFilterColumn / layout の top・left・width)。
  let lastFocusKey: string | null = null;
  // 追加(1.17.0 の実アプリの点検 HF3-02): 入れたい欄がまだ無い(大きな列の候補を集めている間など)のでパネルにフォーカスを
  //   置いた。欄が描かれたら、フォーカスがパネルのままなら欄へ移します。
  let focusFallbackPending = false;
  // 欄が描かれるのをパネルの DOM の変化で待ちます(Solid 版は候補が届いても update が呼ばれないため)。
  let fallbackObserver: MutationObserver | null = null;
  let lastVisibleColumns: GridColumn<T>[] | null = null;

  const setLayout = (next: FilterPopoverLayout | null) => {
    const current = store.getSnapshot();
    const prev = current.layout;
    if (
      prev === next ||
      (prev !== null &&
        next !== null &&
        prev.top === next.top &&
        prev.left === next.left &&
        prev.width === next.width &&
        prev.maxHeight === next.maxHeight)
    ) {
      return;
    }
    store.setSnapshot({ ...current, layout: next });
  };

  const openedColumn = () =>
    args === null ? null : resolveOpenedFilterColumn(args.visibleColumns, store.getSnapshot().state);

  // アンカー: root 内のヘッダーセル(展開行カード内のネストしたグリッドのセルは除外)。
  const resolveAnchor = (openedColumnKey: string): HTMLElement | null => {
    const rootEl = args?.gridRootRef.current ?? null;
    if (!rootEl) {
      return null;
    }
    const columnKey = args?.resolveAnchorColumnKey?.(openedColumnKey) ?? openedColumnKey;
    // 追加(1.17.0 / 見出しのフィルター欄): 欄の段があれば欄のセルの下に出します(列見出しの下だと欄に重なる)。
    const filterCells = rootEl.querySelectorAll<HTMLElement>('[data-ssg-header-filter-key]');
    const filterCell = Array.from(filterCells).find(
      (cell) => cell.dataset.ssgHeaderFilterKey === columnKey && !isInsideDetailCardOf(rootEl, cell),
    );
    if (filterCell !== undefined) {
      return filterCell;
    }
    const headerCells = rootEl.querySelectorAll<HTMLElement>('[data-ssg-col-key]');
    return (
      Array.from(headerCells).find(
        (cell) => cell.dataset.ssgColKey === columnKey && !isInsideDetailCardOf(rootEl, cell),
      ) ?? null
    );
  };

  const updateLayout = () => {
    const state = store.getSnapshot().state;
    if (!state || !anchorElement) {
      setLayout(null);
      return;
    }
    // 修正(audit C-4): 開いたまま横スクロールしてアンカーのヘッダーセルが横の仮想化で外れると、
    //   0 矩形を基準に左上へ飛んでいました。外れていたら同じ列のヘッダーセルを探し直し、見つからなければ
    //   直前の位置のまま動かしません(閉じると入力途中の条件が消えるため閉じない)。
    if (!anchorElement.isConnected) {
      const next = resolveAnchor(state.columnKey);
      if (next === null) {
        return;
      }
      anchorElement = next;
    }
    const anchorRect = anchorElement.getBoundingClientRect();
    const column = openedColumn();
    const filterType = column?.filterType;
    const estimatedPopupHeight =
      filterType === 'numberSet' || filterType === 'textSet' || filterType === 'dateSet'
        ? ESTIMATED_COMBO_POPUP_HEIGHT
        : filterType === 'set'
          ? ESTIMATED_SET_POPUP_HEIGHT
          : ESTIMATED_POPUP_HEIGHT;
    const { top, left, maxHeight } = computeFilterPopoverPlacement({
      anchorTop: anchorRect.top,
      anchorBottom: anchorRect.bottom,
      anchorRight: anchorRect.right,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      popupWidth: POPUP_WIDTH,
      popupHeight: measuredHeight ?? estimatedPopupHeight,
      offsetY: OFFSET_Y,
      viewportMargin: VIEWPORT_MARGIN,
    });
    setLayout({ top, left, width: POPUP_WIDTH, maxHeight });
  };

  const cancelFocusFrames = () => {
    if (focusFrame1 !== null) {
      cancelAnimationFrame(focusFrame1);
      focusFrame1 = null;
    }
    if (focusFrame2 !== null) {
      cancelAnimationFrame(focusFrame2);
      focusFrame2 = null;
    }
  };

  const stopFallbackWatch = () => {
    focusFallbackPending = false;
    fallbackObserver?.disconnect();
    fallbackObserver = null;
  };

  const disconnectObserver = () => {
    resizeObserver?.disconnect();
    resizeObserver = null;
    observedPanel = null;
  };

  // restoreFocus: 'opener' = 開いた見出しのフィルター欄があればそこへ(無ければグリッド)/ 'grid' = グリッドへ / 'none' = 戻さない。
  const closeWith = (restoreFocus: 'opener' | 'grid' | 'none') => {
    const fieldKey = openerFieldKey;
    openerFieldKey = null;
    store.setSnapshot({ state: null, layout: null });
    anchorElement = null;
    textInputRef.current = null;
    selectRef.current = null;
    measuredHeight = null;
    bindings.detach();
    disconnectObserver();
    cancelFocusFrames();
    lastFocusKey = null;
    stopFallbackWatch();
    if (args === null || restoreFocus === 'none') {
      return;
    }
    if (restoreFocus === 'opener' && fieldKey !== null) {
      restoreHeaderFilterFocus(args.gridRootRef, fieldKey);
      return;
    }
    restoreGridFocus(args.gridRootRef);
  };
  const close = (restoreFocus?: unknown) =>
    closeWith(restoreFocus === 'none' || restoreFocus === 'grid' ? restoreFocus : 'opener');

  const bindings = createPopoverWindowBindings({
    onResize: updateLayout,
    onScroll: updateLayout,
    isInside: (target) => !isFilterPopoverOutsideTarget(target, panelRef.current),
    // グリッド外を押して閉じたときは押下先にフォーカスを残します(監査 C-3)。
    onOutsidePointerDown: (target) =>
      closeWith(args !== null && isInsideGridRoot(args.gridRootRef, target) ? 'grid' : 'none'),
    // 追加(段階 2 DF-23): グリッドが隠れたら閉じます(隠れたグリッドへフォーカスは戻さない)。
    getGridRoot: () => args?.gridRootRef.current ?? null,
    onGridHidden: () => closeWith('none'),
    // 追加(1.3.0 / S6-21): 別のグリッドのポップアップが開いたら閉じます(押した先にフォーカスを残す)。
    onOtherGridPopupOpen: () => closeWith('none'),
    // 追加(lazy-popups): パネルが未描画の間(部品の遅延読み込み中)は Escape で閉じます(開いている間はグリッドの
    //   キーボード操作が止まるため、見えないまま閉じられなくならないように)。描画後の Escape は従来どおり
    //   パネル側(入力欄)とツールパネルの suppressEscape が扱います。
    onKeyDown: (event) => {
      if (event.key !== 'Escape' || panelRef.current !== null) {
        return;
      }
      event.preventDefault();
      close();
    },
  });

  const open = (column: GridColumn<T>) => {
    if (args === null || !args.enableColumnFilter) {
      return;
    }
    const { gridRootRef, resolveColumnFilterType, columnFilterValues, resolveFilterConditions } = args;
    openerFieldKey = captureHeaderFilterOpener(gridRootRef.current);
    blurForPopover(gridRootRef.current);

    anchorElement = resolveAnchor(column.key);

    const filterType: ColumnFilterUiType =
      column.filterType === 'auto' && resolveColumnFilterType
        ? resolveColumnFilterType(column)
        : ((column.filterType ?? 'text') as ColumnFilterUiType);

    const currentValue = columnFilterValues[column.key];
    const numberDraft =
      filterType === 'number'
        ? numberFilterValueToConditionDraft(
            isNumberColumnFilterValue(currentValue) ? currentValue : undefined,
          )
        : filterType === 'numberSet'
          ? parsedNumberFilterToConditionDraft(
              isNumberSetColumnFilterValue(currentValue) ? currentValue.condition : undefined,
            )
          : null;
    const filterConditions = resolveFilterConditions?.(column, filterType) ?? 1;
    // 変更(1.17.0 / 2 つの条件): text / date の列も、2 つの条件の列か「含む」以外の条件(見出しの欄の条件のボタン・applyState)の
    //   ときは条件の選択を出します(出さないと適用で条件の種類が消える)。
    const textDraft =
      filterType === 'textSet'
        ? parsedTextFilterToConditionDraft(
            isTextSetColumnFilterValue(currentValue) ? currentValue.condition : undefined,
          )
        : (filterType === 'text' || filterType === 'date') &&
            (filterConditions === 2 || usesTextFilterOperators(currentValue))
          ? textLikeValueToConditionDraft(currentValue)
          : null;
    const dateDraft =
      filterType === 'dateSet'
        ? parsedDateFilterToConditionDraft(
            isDateSetColumnFilterValue(currentValue) ? currentValue.condition : undefined,
          )
        : null;

    store.setSnapshot({
      ...store.getSnapshot(),
      state: {
        columnKey: column.key,
        filterType,
        draftValue: columnFilterValueToDraftText(currentValue),
        numberDraft,
        textDraft,
        dateDraft,
        filterConditions,
        second: readSecondConditionDraft(filterType, currentValue),
      },
    });
    updateLayout();
    bindings.attach();
  };

  const patchState = (patch: Partial<HeaderFilterPopoverState>) => {
    const current = store.getSnapshot();
    if (!current.state) {
      return;
    }
    store.setSnapshot({ ...current, state: { ...current.state, ...patch } });
  };

  // パネル実測(ResizeObserver)の接続 / 切断を「開いていてパネル要素があるか」で同期します。
  const syncObserver = () => {
    const panel = panelRef.current;
    const rendered = store.getSnapshot().layout !== null && panel !== null;
    if (!rendered || typeof ResizeObserver === 'undefined') {
      disconnectObserver();
      return;
    }
    if (observedPanel === panel) {
      return;
    }
    disconnectObserver();
    resizeObserver = new ResizeObserver(() => {
      const nextHeight = panelRef.current?.getBoundingClientRect().height ?? null;
      if (nextHeight === null || nextHeight === measuredHeight) {
        return;
      }
      measuredHeight = nextHeight;
      updateLayout();
    });
    resizeObserver.observe(panel);
    observedPanel = panel;
  };

  // 入力欄へのフォーカス予約(列 / 配置が変わったときだけ)。
  const syncFocus = () => {
    const { state, layout } = store.getSnapshot();
    const column = openedColumn();
    if (!state || !column || !layout) {
      cancelFocusFrames();
      lastFocusKey = null;
      return;
    }
    // 追加(lazy-popups): パネルがまだ描画されていない間(ポップオーバー部品の遅延読み込み中)は予約しません。
    //   読み込み後の描画で呼ばれる update で改めて予約し、初回オープンでも入力欄へフォーカスします。
    if (panelRef.current === null) {
      cancelFocusFrames();
      lastFocusKey = null;
      return;
    }
    // 旧 useMemo の deps(columnKey / visibleColumns 参照 / filterType)と layout 座標で判定します。
    const visibleColumnsChanged = lastVisibleColumns !== args?.visibleColumns;
    const key = `${state.columnKey}|${state.filterType}|${layout.top}|${layout.left}|${layout.width}`;
    if (!visibleColumnsChanged && lastFocusKey === key) {
      return;
    }
    lastFocusKey = key;
    lastVisibleColumns = args?.visibleColumns ?? null;
    cancelFocusFrames();
    stopFallbackWatch();
    // 変更(1.17.0 の実アプリの点検 HF3-02): 'auto' の列は推定した後の種類で見ます(select と推定した列で select へ入れなかった)。
    const filterType = state.filterType;
    // 入れたい欄が無いときはパネルそのもの(tabIndex -1)へ置きます(10 万行を超える列の候補を集めている間・値の無い条件など。
    //   これまではどこにもフォーカスが無く(body)、Escape でも閉じなかった)。
    const focusPanelUntilReady = () => {
      const panel = panelRef.current;
      if (panel === null) {
        return;
      }
      panel.focus({ preventScroll: true });
      focusFallbackPending = true;
      if (typeof MutationObserver !== 'undefined') {
        fallbackObserver = new MutationObserver(() => settleFallbackFocus());
        fallbackObserver.observe(panel, { childList: true, subtree: true });
      }
    };
    focusFrame1 = requestAnimationFrame(() => {
      focusFrame1 = null;
      focusFrame2 = requestAnimationFrame(() => {
        focusFrame2 = null;
        if (filterType === 'select') {
          const select = selectRef.current;
          if (select) {
            select.focus();
          } else {
            focusPanelUntilReady();
          }
          return;
        }
        // 追加(1.0.2 / 2026-11-09 実アプリの総点検 L-10): タッチが主の端末(pointer: coarse)では入力欄へフォーカスしません
        //   (ソフトキーボードが出て値の一覧を覆うため)。フォーカスはポップオーバーそのもの(tabIndex -1)へ置き、Escape や
        //   Tab の巡回はこれまでどおり効くようにします。入力欄はタップすれば入れます。
        if (isCoarsePointer()) {
          panelRef.current?.focus({ preventScroll: true });
          return;
        }
        const inputElement = textInputRef.current;
        if (!inputElement) {
          focusPanelUntilReady();
          return;
        }
        inputElement.focus();
        if (inputElement.type === 'text') {
          const end = inputElement.value.length;
          inputElement.setSelectionRange(end, end);
        }
      });
    });
  };

  // パネルに置いたフォーカスを、描かれた欄へ移します(フォーカスがほかへ動いていたら何もしない)。
  const settleFallbackFocus = () => {
    if (!focusFallbackPending) {
      return;
    }
    const panel = panelRef.current;
    const state = store.getSnapshot().state;
    if (panel === null || state === null) {
      stopFallbackWatch();
      return;
    }
    const root = panel.getRootNode() as Document | ShadowRoot;
    if (root.activeElement !== panel) {
      stopFallbackWatch();
      return;
    }
    const target = state.filterType === 'select' ? selectRef.current : textInputRef.current;
    if (target === null || !target.isConnected) {
      return;
    }
    stopFallbackWatch();
    target.focus({ preventScroll: true });
  };

  return {
    update: (next) => {
      args = next;
      syncObserver();
      syncFocus();
      settleFallbackFocus();
    },
    subscribe: store.subscribe,
    getSnapshot: store.getSnapshot,
    panelRef,
    textInputRef,
    selectRef,
    open,
    close,
    updateDraft: (value) => patchState({ draftValue: value }),
    updateNumberDraft: (draft) => patchState({ numberDraft: draft }),
    updateTextDraft: (draft) => patchState({ textDraft: draft }),
    updateDateDraft: (draft) => patchState({ dateDraft: draft }),
    updateSecondDraft: (second) => patchState({ second }),
    patchDrafts: (patch) => patchState(patch),
    dispose: () => {
      bindings.detach();
      disconnectObserver();
      cancelFocusFrames();
      stopFallbackWatch();
    },
  };
};