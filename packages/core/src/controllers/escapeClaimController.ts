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
import type { GridSelection } from '../model/gridTypes.unbound';
import { getEventTarget } from '../utils/shadowDom';

type ReadonlyRef<T> = { readonly current: T };

// グリッドのポップアップ(body 直下に描くパネル)。この中の Escape は、パネルを閉じるのに使う。
// 変更(1.18.0): メモの画面(.ssg-note-editor)も。
export const GRID_POPUP_SELECTOR =
  '.ssg-menu-panel, .ssg-filter-popover, .ssg-toolpanel, .ssg-select-editor-popover, .ssg-note-editor';

// Escape で外す選択があるか(1 セルだけの選択はアクティブセルと同じで、外しても見た目が変わらない)。
export const isClearableSelection = (selection: GridSelection): boolean => {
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
export const beginEscapeCancelableDrag = (): (() => void) => {
  activeEscapeDrags += 1;
  let released = false;
  return () => {
    if (!released) {
      released = true;
      activeEscapeDrags -= 1;
    }
  };
};

export const createEscapeClaimController = (): EscapeClaimController => {
  let args: EscapeClaimArgs | null = null;
  let listening = false;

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
        listening = true;
      }
    },
    dispose: () => {
      if (listening) {
        window.removeEventListener('keydown', handleKeyDown, true);
        listening = false;
      }
    },
  };
};