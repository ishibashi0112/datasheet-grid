// 追加(1.0.1 / 2026-11-09 実アプリの総点検 AP-17): グリッドが使う Escape(編集の取り消し・グリッドのメニューや
//   ポップアップを閉じる・範囲の選択を外す)で、グリッドを入れたダイアログ(Radix / Headless UI / Mantine / 素の <dialog>)
//   まで閉じないようにします(React 非依存)。
//   - ダイアログの多くは window / document の capture で Escape を聞き、グリッドの keydown より先に閉じていた。
//   - グリッドが表示されている間、window の keydown を capture で聞き、グリッドが使う Escape だけを
//     「使う」と印を付けます: preventDefault(Radix / Headless UI / 素の <dialog> はこれで閉じない)、Mantine の Modal が見る
//     `data-mantine-stop-propagation` をその要素へ一時的に付ける、印(isEscapeClaimedByGrid)。印の付いた Escape はグリッドの
//     ルートの keydown で伝播も止めます(React Aria = HeroUI のモーダルは React のイベントで閉じるため)。
//   - グリッドが使わない Escape(セルを選んでいるだけ・上部バーの入力欄など)には何もしません(ダイアログが閉じる)。
//   - 窓の capture に先に付いたリスナー(グリッドより後に開いたダイアログなど)より先には動けません。
//   - 追加(1.18.0 の点検 MN1-01): 開いたダイアログの中に後から描いたグリッド(Mantine の Modal を開いてから行が届く)では、
//     Mantine の window の capture のリスナーがグリッドより先に付き、キーの時点の印より先に閉じていました。グリッドが Escape を
//     使う間は、フォーカスのある要素に `data-mantine-stop-propagation` を前もって付けておきます(状態が変わるたび・フォーカスが
//     移るたびに見直す)。
import type { GridSelection } from '../model/gridTypes.unbound';
import { getDeepActiveElement, getEventTarget } from '../utils/shadowDom';

type ReadonlyRef<T> = { readonly current: T };

// グリッドのポップアップ(body 直下に描くパネル)。この中の Escape は、パネルを閉じるのに使う。
// 変更(1.18.0): メモの画面(.ssg-note-editor)も。
export const GRID_POPUP_SELECTOR =
  '.ssg-menu-panel, .ssg-filter-popover, .ssg-toolpanel, .ssg-select-editor-popover, .ssg-note-editor';

// Escape で外す選択があるか(1 セルだけの選択はアクティブセルと同じで、外しても見た目が変わらない)。
// 変更(1.19.0 / 複数の範囲): 足した範囲があれば外す選択がある。
export const isClearableSelection = (
  selection: GridSelection,
  extraSelections?: readonly unknown[] | undefined,
): boolean => {
  if (extraSelections !== undefined) {
    return true;
  }
  if (selection === null) {
    return false;
  }
  if (selection.type !== 'cell') {
    return true;
  }
  const { start, end } = selection.range;
  return start.row !== end.row || start.col !== end.col;
};

export type EscapeClaimArgs = {
  gridRootRef: ReadonlyRef<HTMLElement | null>;
  // keydown の対象の要素で、グリッドがその Escape を使うか(グリッドの今の状態で決める)。
  isClaimedTarget: (target: Element, root: HTMLElement) => boolean;
  // グリッドの状態の変化を聞く口(前もって付ける印を見直す。省けば update とフォーカスの移動のときだけ見直す)。
  subscribe?: ((listener: () => void) => () => void) | undefined;
};

export type EscapeClaimController = {
  update: (args: EscapeClaimArgs) => void;
  dispose: () => void;
};

const claimedEvents = new WeakSet<Event>();
const preventedAfterClaim = new WeakSet<Event>();

// グリッドが使うと印を付けた Escape か(グリッドのルートの keydown で伝播を止めるのに使う)。
export const isEscapeClaimedByGrid = (event: Event): boolean => claimedEvents.has(event);

// Escape を中の部品(日付のカレンダー・利用側の入力部品など)が先に扱ったか(preventDefault したか)。印を付けた Escape は
//   ここで既に preventDefault 済みなので、その後に呼ばれた preventDefault だけを数えます。
export const isEscapePreventedInside = (event: Event): boolean =>
  claimedEvents.has(event) ? preventedAfterClaim.has(event) : event.defaultPrevented;

const MANTINE_STOP_ATTRIBUTE = 'data-mantine-stop-propagation';

// 追加(1.0.2 / 1.0.1 のレビュー RA-6 の残り): 行 / 列 / フィルハンドルのドラッグの最中の Escape は、ドラッグをやめるのに使います
//   (1 セルを選んだままドラッグしてやめると、印が付かずにダイアログまで閉じていた)。各ドラッグは始めるときに数を足し、
//   終わるときに戻します(戻り値を呼ぶ。2 回呼んでも 1 回だけ戻す)。ドラッグのキーの聞き取りは window の capture 相で
//   (印の付いた Escape はグリッドのルートで伝播を止めるため)。
let activeEscapeDrags = 0;
// 前もって付ける印を見直す口(グリッドごと)。ドラッグを始めた・終えたときにも見直します。
const standingRefreshers = new Set<() => void>();
export const beginEscapeCancelableDrag = (): (() => void) => {
  activeEscapeDrags += 1;
  for (const refresh of standingRefreshers) {
    refresh();
  }
  let released = false;
  return () => {
    if (!released) {
      released = true;
      activeEscapeDrags -= 1;
      for (const refresh of standingRefreshers) {
        refresh();
      }
    }
  };
};

export const createEscapeClaimController = (): EscapeClaimController => {
  let args: EscapeClaimArgs | null = null;
  let listening = false;
  let subscribedTo: EscapeClaimArgs['subscribe'] = undefined;
  let unsubscribe: (() => void) | null = null;
  // 前もって印を付けた要素(自分で付けたものだけ。外すときに外す)。
  let standing: Element[] = [];
  const setStanding = (elements: readonly Element[]) => {
    if (elements.length === standing.length && elements.every((element, index) => element === standing[index])) {
      return;
    }
    for (const element of standing) {
      if (!elements.includes(element)) {
        element.removeAttribute(MANTINE_STOP_ATTRIBUTE);
      }
    }
    const next: Element[] = [];
    for (const element of elements) {
      if (standing.includes(element)) {
        next.push(element);
      } else if (!element.hasAttribute(MANTINE_STOP_ATTRIBUTE)) {
        element.setAttribute(MANTINE_STOP_ATTRIBUTE, 'true');
        next.push(element);
      }
    }
    standing = next;
  };
  const refreshStanding = () => {
    const current = args;
    const root = current?.gridRootRef.current ?? null;
    const target = root === null ? null : getDeepActiveElement();
    if (current === null || root === null || target === null) {
      setStanding([]);
      return;
    }
    if (activeEscapeDrags === 0 && !current.isClaimedTarget(target, root)) {
      setStanding([]);
      return;
    }
    // Shadow root の中のフォーカスでは、window で読む event.target(host = document.activeElement)にも付けます。
    const host = target.ownerDocument.activeElement;
    setStanding(host !== null && host !== target ? [target, host] : [target]);
  };
  // 状態の変化の通知は 1 つのマイクロタスクにまとめて見直します(描く途中に属性を書かない)。
  let refreshQueued = false;
  const queueRefresh = () => {
    if (refreshQueued) {
      return;
    }
    refreshQueued = true;
    queueMicrotask(() => {
      refreshQueued = false;
      if (listening) {
        refreshStanding();
      }
    });
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    // 変更(1.0.1 のレビュー RA-6): 同じ Escape に印を付けるのは 1 回だけ(グリッドが複数あるとき、2 つ目のグリッドの
    //   preventDefault を「中の部品が扱った」と数えないように)。
    if (event.key !== 'Escape' || event.isComposing || event.keyCode === 229 || args === null || claimedEvents.has(event)) {
      return;
    }
    const root = args.gridRootRef.current;
    // 変更(1.3.0 / S11-03): window で受けるので、Shadow root の中のキーの target は host です。押した要素はグリッドの木へ
    //   付け替えて見ます(グリッドの中の Web Component の中の要素なら、その host)。
    const target = getEventTarget(event, root);
    if (
      root === null ||
      !(target instanceof Element) ||
      (activeEscapeDrags === 0 && !args.isClaimedTarget(target, root))
    ) {
      return;
    }
    claimedEvents.add(event);
    event.preventDefault();
    // この後の preventDefault(中の部品が扱った印)を数えられるようにします。
    const preventDefault = event.preventDefault.bind(event);
    event.preventDefault = () => {
      preventedAfterClaim.add(event);
      preventDefault();
    };
    // 変更(1.3.0 の別視点のレビュー): Shadow root の中のグリッドでは、window で読む event.target(host)にも付けます
    //   (Mantine は window で event.target の印を見る)。
    const marked = new Set<Element>([target]);
    if (event.target instanceof Element) {
      marked.add(event.target);
    }
    for (const element of marked) {
      if (!element.hasAttribute(MANTINE_STOP_ATTRIBUTE)) {
        element.setAttribute(MANTINE_STOP_ATTRIBUTE, 'true');
        setTimeout(() => {
          element.removeAttribute(MANTINE_STOP_ATTRIBUTE);
        }, 0);
      }
    }
  };

  return {
    update: (next) => {
      args = next;
      if (!listening && typeof window !== 'undefined') {
        window.addEventListener('keydown', handleKeyDown, true);
        window.addEventListener('focusin', queueRefresh, true);
        window.addEventListener('focusout', queueRefresh, true);
        standingRefreshers.add(queueRefresh);
        listening = true;
      }
      if (next.subscribe !== subscribedTo) {
        unsubscribe?.();
        subscribedTo = next.subscribe;
        unsubscribe = next.subscribe?.(queueRefresh) ?? null;
      }
      if (listening) {
        queueRefresh();
      }
    },
    dispose: () => {
      unsubscribe?.();
      unsubscribe = null;
      subscribedTo = undefined;
      if (listening) {
        window.removeEventListener('keydown', handleKeyDown, true);
        window.removeEventListener('focusin', queueRefresh, true);
        window.removeEventListener('focusout', queueRefresh, true);
        standingRefreshers.delete(queueRefresh);
        listening = false;
      }
      setStanding([]);
    },
  };
};