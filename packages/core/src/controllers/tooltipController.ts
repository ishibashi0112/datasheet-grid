// 追加(非依存化 ③-1): カスタムツールチップのコントローラです(React 非依存。旧 hooks/useGridTooltip の
//   本体をそのまま移設)。title 属性のブラウザ標準ツールチップを置き換えます。
//
// 仕組み:
//   - 表示対象は `data-ssg-tooltip="文言"` 属性(静的)または `data-ssg-tooltip-overflow`(省略時のみ
//     全文表示のマーカー)を持つ要素です。window の pointerover / focusin(capture)委譲 + closest() で
//     拾うため、グリッド内・ポータル(popover / panel / menu)内のどちらでも 1 系統で動きます。
//   - 表示要素は body 直下シングルトンの `.ssg-tooltip` 1 枚です。複数グリッドが同居しても
//     モジュールスコープの refCount で共有し、最後の dispose で撤去します(文言は data 属性から
//     都度読むため、インスタンス別の状態は不要です)。
//   - 表示は SHOW_DELAY_MS 遅延。一度表示した後 WARMUP_MS 以内の連続 hover は即時表示します。
//     位置計算は logic/tooltipGeometry.ts の純関数です。
//   - 非表示条件: 対象からの pointerout / focusout・pointerdown・scroll(capture)・Escape。ボタンを押したままの
//     pointerover(ドラッグ / 範囲選択中)では表示しません。
//     Escape は window keydown capture で拾いますが、hide のみで stopPropagation しません
//     (POP-KEY の popover close 系と干渉させないため)。
//   - classNames.tooltip(slot)は setSlot で反映します。要素は共有のため、複数グリッド同居時は
//     最後に setSlot したグリッドの値が使われます。
//
// 使い方(フレームワーク側のアダプタ):
//   const controller = acquireTooltipController(slot);   // マウント時(refCount +1、初回でリスナー設置)
//   controller.setSlot(nextSlot);                          // スロット変更時
//   controller.dispose();                                  // アンマウント時(refCount -1、最後で撤去)
//   React 版は hooks/useGridTooltip.ts(useEffect 2 本)。Solid 版は onMount / onCleanup / createEffect。
//
// 既知の制約(実機確認ポイント):
//   - `disabled` 属性付きフォーム要素上の pointer イベントはブラウザ差があります(近年の
//     Chrome / Edge は pointerover が発火・旧挙動のブラウザは抑止)。
import { computeTooltipPlacement } from '../logic/tooltipGeometry';
import { applySlotToElement, type AppliedSlot } from '../logic/slotDom';
import type { GridResolvedSlot } from '../model/gridTypes.unbound';
import { syncPortalTokens } from '../utils/portalTokens';
import { appendToPopupContainer, getPopupContainerFor } from '../utils/popupContainer';
import { findElementById, getActiveElement, getEventTarget, getShadowRoot } from '../utils/shadowDom';

const TOOLTIP_ATTRIBUTE = 'data-ssg-tooltip';
const TOOLTIP_OVERFLOW_ATTRIBUTE = 'data-ssg-tooltip-overflow';
const TOOLTIP_SELECTOR = `[${TOOLTIP_ATTRIBUTE}], [${TOOLTIP_OVERFLOW_ATTRIBUTE}]`;
const SHOW_DELAY_MS = 350;
const WARMUP_MS = 800;

export type TooltipController = {
  // classNames.tooltip の反映(共有要素へ。生成前なら生成時に適用)。
  setSlot: (slot: GridResolvedSlot | undefined) => void;
  // 参照を 1 つ返します。最後の dispose でリスナーと要素を撤去します。2 回呼んでも 2 回目は no-op。
  dispose: () => void;
};

// モジュールスコープの共有状態です(シングルトン。複数グリッド同居時は refCount で共有)。
let refCount = 0;
let tooltipEl: HTMLDivElement | null = null;
let showTimerId: number | null = null;
let warmupUntil = 0;
let currentTarget: Element | null = null;
let tooltipSlot: GridResolvedSlot | undefined;
let appliedTooltipSlot: AppliedSlot | undefined;
// 追加(1.0.1 / 2026-11-09 実アプリの総点検 AP-35): キーボード / タップでアクティブセルになった検査 NG のセルに出したツールチップの
//   対象と、そのグリッドのフォーカスを持つ要素です(タップの指を離したときの pointerout では閉じず、グリッドの外へフォーカスが
//   移ったら閉じる)。
let activatedTarget: Element | null = null;
let activatedFocusRoot: Element | null = null;
// 追加(1.0.2 / 2026-11-09 実アプリの総点検 RV-D2): グリッド(フォーカスを持つ要素)ごとの今のアクティブセルの id です
//   (scheduleActiveCellTooltip で控え、hideActiveCellTooltip で消す)。Escape / ホイール / 押したことで閉じた後、同じセルを
//   押し直したら出し直すために使います(アクティブセルが変わらないので予約し直されず、別のセルへ移って戻るまで出なかった)。
const activeCellIds = new WeakMap<Element, string>();

function syncTooltipSlot(el: HTMLDivElement) {
  appliedTooltipSlot = applySlotToElement(el, tooltipSlot, appliedTooltipSlot);
}

// 変更(1.1.0 / 2026-11-09 実アプリの総点検 AP-07): 対象の表(またはポップアップ)の描く場所へ入れます(既定はグリッドを囲む
//   ダイアログの中。core utils/popupContainer)。表ごとに違う場所なら、出すたびに移します。
function ensureTooltipElement(target: Element): HTMLDivElement {
  const container = getPopupContainerFor(target);
  if (tooltipEl !== null) {
    appendToPopupContainer(tooltipEl, container);
    return tooltipEl;
  }
  const el = document.createElement('div');
  el.className = 'ssg-tooltip';
  // スクリーンリーダーには読ませません(文言は対象側の aria-label / テキストが担うため)。
  el.setAttribute('aria-hidden', 'true');
  appliedTooltipSlot = undefined;
  syncTooltipSlot(el);
  appendToPopupContainer(el, container);
  tooltipEl = el;
  return el;
}

function clearShowTimer() {
  if (showTimerId !== null) {
    window.clearTimeout(showTimerId);
    showTimerId = null;
  }
}

// 追加(1.0 前の最終チェック FC-27): 表示中に対象が DOM から外れたら(再描画 / 仮想化で行が外れた)閉じます。外れた要素からは
//   pointerout が来ないため、押す / スクロール / Esc まで残っていた。表示中だけフレームごとに isConnected を見ます。
let watchFrameId: number | null = null;

function stopWatchingTarget() {
  if (watchFrameId !== null) {
    cancelAnimationFrame(watchFrameId);
    watchFrameId = null;
  }
}

function watchTarget() {
  stopWatchingTarget();
  if (typeof requestAnimationFrame !== 'function') {
    return;
  }
  const tick = () => {
    watchFrameId = null;
    if (currentTarget === null) {
      return;
    }
    if (!currentTarget.isConnected) {
      hideTooltip();
      return;
    }
    // 追加(1.17.0): キーボードで出したツールチップ(revealTooltip / アクティブセル)は、対象の文言が消えたら閉じます
    //   (見出しのフィルター欄の読めない式を打ち直して読めるようになった)。
    if (currentTarget === activatedTarget && (currentTarget.getAttribute(TOOLTIP_ATTRIBUTE) ?? '') === '') {
      hideTooltip();
      return;
    }
    watchFrameId = requestAnimationFrame(tick);
  };
  watchFrameId = requestAnimationFrame(tick);
}

function hideTooltip() {
  clearShowTimer();
  stopWatchingTarget();
  if (currentTarget !== null) {
    // 表示中からの hide のみウォームアップを開始します(未表示の hide で延長しないため)。
    warmupUntil = Date.now() + WARMUP_MS;
  }
  currentTarget = null;
  activatedTarget = null;
  activatedFocusRoot = null;
  if (tooltipEl !== null) {
    tooltipEl.classList.remove('ssg-tooltip--visible');
  }
}

function showTooltipFor(target: Element) {
  // 修正(audit C-10): 表示待ちの間に対象が再描画で DOM から外れたら出しません(外れた要素の矩形は 0 で、
  //   画面左上に出て pointerout も来ないまま残るため)。
  if (!target.isConnected) {
    return;
  }
  // 静的 data-ssg-tooltip があればその値を、無ければ overflow マーカーとみなし textContent を使います。
  //   追加(見直し): overflow マーカーに値があれば(合計行の「平均 482.1」のように表示を組み立てたセル)その値を使います。
  const staticText = target.getAttribute(TOOLTIP_ATTRIBUTE);
  const overflowText = target.getAttribute(TOOLTIP_OVERFLOW_ATTRIBUTE);
  const text =
    staticText !== null && staticText !== ''
      ? staticText
      : overflowText !== null && overflowText !== ''
        ? overflowText
        : (target.textContent ?? '').trim();
  if (text === '') {
    return;
  }
  const el = ensureTooltipElement(target);
  // 表示対象の祖先(.ssg-theme-dark)からテーマを解決します(複数グリッドがテーマ混在でも
  //   「hover した要素側のテーマ」で表示)。
  el.classList.toggle(
    'ssg-theme-dark',
    target.closest('.ssg-theme-dark') !== null,
  );
  // 追加(段階 2 DU-13): theme="class" の表のツールチップも同じ修飾子(ダークかどうかは CSS が祖先の .dark で決める)。
  el.classList.toggle('ssg-theme-class', target.closest('.ssg-theme-class') !== null);
  // 追加(motion-0): モーション停止もテーマと同じく祖先(.ssg-motion-off)から解決します。
  el.classList.toggle(
    'ssg-motion-off',
    target.closest('.ssg-motion-off') !== null,
  );
  // 追加(DevBI の報告): 表示対象の表(またはポップアップ)で決まったトークン(--ssg-*)を写します(body 直下のため
  //   継承で届かない)。グリッドの外の利用側の要素なら、前に写した値を外すだけです。
  syncPortalTokens(target, el);
  el.textContent = text;
  // 実寸(offsetWidth/Height)を得るため、いったん原点へ置いてから配置します。
  el.style.left = '0px';
  el.style.top = '0px';
  const placement = computeTooltipPlacement({
    targetRect: target.getBoundingClientRect(),
    tipWidth: el.offsetWidth,
    tipHeight: el.offsetHeight,
    viewportWidth: window.innerWidth,
  });
  el.style.left = `${placement.left}px`;
  el.style.top = `${placement.top}px`;
  el.classList.add('ssg-tooltip--visible');
  currentTarget = target;
  watchTarget();
}

// 追加(1.0.2 / 2026-11-09 実アプリの総点検 D-06): 切れているか。要素そのものに加えて、直下の子(既定の文字のセルの
//   .ssg-cell-value のように、自分で縮んで省略記号を付ける箱)が切れているときも数えます(子が縮むと要素の scrollWidth は
//   増えないので、右寄せ / 中央寄せのセルでは 0.41 から出ていなかった)。
function isClipped(element: Element): boolean {
  if (element.scrollWidth > element.clientWidth + 1) {
    return true;
  }
  for (const child of Array.from(element.children)) {
    if (child.scrollWidth > child.clientWidth + 1) {
      return true;
    }
  }
  return false;
}

// 追加(1.3.0 の別視点のレビュー): リスナーを付けた所(window か、グリッドのある Shadow root)の木です。イベントの要素は
//   その木へ付け替えて見ます(セルの中に置いた Web Component の中の要素ではなく、その host = セルの中)。
const eventTree = (event: Event): Node | Window | null => event.currentTarget as Node | Window | null;

function handlePointerOverOrFocusIn(event: Event) {
  const node = getEventTarget(event, eventTree(event));
  if (!(node instanceof Element)) {
    return;
  }
  // 修正(M-12 fix): ボタンを押したまま(列 / 行のドラッグ、範囲選択)の移動では出しません。押下で一度消えても、
  //   直後のウォームアップ中にドラッグ先の列名ラベルや grip の上を通ると即時に出て、ドラッグ中に残っていました。
  if (typeof PointerEvent !== 'undefined' && event instanceof PointerEvent && event.buttons !== 0) {
    return;
  }
  // overflow マーカーだけの要素は、実際に省略(クリップ)されているときだけ表示します。
  // 変更(1.11.0 / 複数選択): 省略されていなければ、外側の対象(エラーやメモの文言のあるセルなど)を探します(セルの中のチップの並びに
  //   マーカーを付けたため。今まではツリーデータの木の列の名前の上で、セルのメモやエラーの文言が出なかった)。
  let target = node.closest(TOOLTIP_SELECTOR);
  while (target !== null && !target.hasAttribute(TOOLTIP_ATTRIBUTE) && !isClipped(target)) {
    target = target.parentElement?.closest(TOOLTIP_SELECTOR) ?? null;
  }
  // 変更(1.11.0 の実アプリの点検 ED3-01): 切れているマーカーでも、同じセルに文言(エラー・メモ・未保存)があればそちらを出します
  //   (文字のセルと同じく文言が勝つ。複数選択のチップが切れたセルで、エラーとメモが出なかった)。
  if (target !== null && !target.hasAttribute(TOOLTIP_ATTRIBUTE)) {
    const cell = target.closest('.ssg-body-cell');
    const owner = cell === null ? null : target.parentElement?.closest(`[${TOOLTIP_ATTRIBUTE}]`);
    if (owner && owner.getAttribute(TOOLTIP_ATTRIBUTE) !== '' && cell?.contains(owner)) {
      target = owner;
    }
  }
  if (target === null || target === currentTarget) {
    return;
  }
  const wasVisible = currentTarget !== null;
  hideTooltip();
  if (wasVisible || Date.now() < warmupUntil) {
    showTooltipFor(target);
  } else {
    showTimerId = window.setTimeout(() => {
      showTimerId = null;
      showTooltipFor(target);
    }, SHOW_DELAY_MS);
  }
}

function handlePointerOutOrFocusOut(event: Event) {
  const node = getEventTarget(event, eventTree(event));
  if (!(node instanceof Element)) {
    return;
  }
  // 追加(1.0.1 / AP-35): アクティブセルのツールチップは、そのグリッドの外へフォーカスが移ったら閉じます。
  if (event.type === 'focusout' && activatedFocusRoot !== null && activatedFocusRoot.contains(node)) {
    const related = (event as FocusEvent).relatedTarget;
    if (!(related instanceof Node && activatedFocusRoot.contains(related))) {
      hideTooltip();
      return;
    }
  }
  const target = node.closest(TOOLTIP_SELECTOR);
  if (target === null) {
    return;
  }
  // 追加(1.0.1 / AP-35): タップで出したツールチップは、指を離したときの pointerout では閉じません(次に押す / スクロール /
  //   Esc で閉じる)。マウスは従来どおり外へ出たら閉じます。
  if (
    target === activatedTarget &&
    typeof PointerEvent !== 'undefined' &&
    event instanceof PointerEvent &&
    event.pointerType !== 'mouse'
  ) {
    return;
  }
  // 対象内部への移動(子要素間)では閉じません。
  const related = (event as PointerEvent | FocusEvent).relatedTarget;
  if (related instanceof Node && target.contains(related)) {
    return;
  }
  hideTooltip();
}

function handleGlobalHide() {
  hideTooltip();
}

// 変更(1.0.1 の確かめ直し L): タップで出したアクティブセルのツールチップは、同じセルをもう一度タップしても閉じません
//   (閉じるとアクティブセルが変わらないので出し直されず、もう一度タップしても読めなかった)。マウスは従来どおり押したら閉じる。
function handlePointerDown(event: Event) {
  const node = getEventTarget(event, eventTree(event));
  if (
    activatedTarget !== null &&
    currentTarget === activatedTarget &&
    typeof PointerEvent !== 'undefined' &&
    event instanceof PointerEvent &&
    event.pointerType !== 'mouse' &&
    node instanceof Node &&
    activatedTarget.contains(node)
  ) {
    return;
  }
  hideTooltip();
}

// 追加(1.0.2 / RV-D2): アクティブセルを押し直したら(指 / ボタンを離したら)、閉じていたメッセージを出し直します。
function handlePointerUp(event: Event) {
  const node = getEventTarget(event, eventTree(event));
  if (!(node instanceof Element)) {
    return;
  }
  const focusRoot = node.closest('.ssg-shell');
  const cellId = focusRoot === null ? undefined : activeCellIds.get(focusRoot);
  if (focusRoot === null || cellId === undefined) {
    return;
  }
  const cell = findElementById(focusRoot, cellId);
  if (cell === null || currentTarget === cell || !cell.contains(node)) {
    return;
  }
  scheduleActiveCellTooltip(cellId, focusRoot);
}

function handleKeyDown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    hideTooltip();
  }
}

// 変更(1.3.0 / Solid 版の品質の段 2 S11-01): Shadow root の中のグリッドでも出します。Shadow root の中の要素どうしの間の
//   pointerover / focusin は window へ届かない(target と relatedTarget が同じ host に付け替わるため)ので、グリッドのある
//   Shadow root にも同じリスナーを付けます(acquireTooltipController の root)。window へも届くイベント(pointerdown / keydown /
//   外から入った pointerover など)は、その Shadow root のリスナーに任せて window では扱いません(Shadow root で受けると target と
//   relatedTarget が付け替わらない)。イベントの要素は、受けた所の木へ付け替えて見ます(eventTree)。

type ListenerTarget = Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;
const LISTENERS: ReadonlyArray<readonly [string, (event: Event) => void]> = [
  ['pointerover', handlePointerOverOrFocusIn],
  ['pointerout', handlePointerOutOrFocusOut],
  ['focusin', handlePointerOverOrFocusIn],
  ['focusout', handlePointerOutOrFocusOut],
  ['pointerdown', handlePointerDown],
  ['pointerup', handlePointerUp],
  ['scroll', handleGlobalHide],
  ['keydown', handleKeyDown as (event: Event) => void],
];

// グリッドのある Shadow root ごとの参照の数です。
const shadowRootRefs = /* @__PURE__ */ new Map<ShadowRoot, number>();

const WINDOW_LISTENERS = /* @__PURE__ */ LISTENERS.map(([type, listener]) => {
  const onWindow = (event: Event) => {
    // 変更(1.3.0 の別視点のレビュー): グリッドのある Shadow root を通ってきたイベント(その Shadow root のリスナーが扱う)は
    //   扱いません。composedPath には通った Shadow root が入ります(中の Web Component の Shadow root から来たときも)。
    const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
    if (path.some((node) => shadowRootRefs.has(node as ShadowRoot))) {
      return;
    }
    listener(event);
  };
  return [type, onWindow] as const;
});

function installListeners(target: ListenerTarget, listeners = LISTENERS) {
  for (const [type, listener] of listeners) {
    target.addEventListener(type, listener, true);
  }
}

function uninstallListeners(target: ListenerTarget, listeners = LISTENERS) {
  for (const [type, listener] of listeners) {
    target.removeEventListener(type, listener, true);
  }
}

function retainShadowRoot(root: ShadowRoot) {
  const count = shadowRootRefs.get(root) ?? 0;
  if (count === 0) {
    installListeners(root);
  }
  shadowRootRefs.set(root, count + 1);
}

function releaseShadowRoot(root: ShadowRoot) {
  const count = shadowRootRefs.get(root) ?? 0;
  if (count <= 1) {
    shadowRootRefs.delete(root);
    uninstallListeners(root);
  } else {
    shadowRootRefs.set(root, count - 1);
  }
}

// 追加(1.0.1 / 2026-11-09 実アプリの総点検 AP-35): アクティブセルが検査 NG のセルなら、そのツールチップ(メッセージ)をすぐ出します。
//   これまではマウスのホバーでしか出ず、タップやキーボードで選んだときはメッセージが分からなかった。
//   アクティブセルが変わった後、スクロールと描き直しが済む 2 フレーム後に、id でセルを探します(スクロールで閉じるため)。
//   グリッドがフォーカスを持っているときだけ出します。戻り値は予約の取り消しです。
export function scheduleActiveCellTooltip(cellId: string, focusRoot: Element | null): () => void {
  if (typeof requestAnimationFrame !== 'function' || refCount === 0) {
    return () => {};
  }
  if (focusRoot !== null) {
    activeCellIds.set(focusRoot, cellId);
  }
  let frameId = requestAnimationFrame(() => {
    frameId = requestAnimationFrame(() => {
      frameId = 0;
      // 変更(1.0.2 / RV-D2): 待っている間に編集を始めた / アクティブセルが無くなった(hideActiveCellTooltip で消えた)ら出しません
      //   (押し直しで予約したものは取り消されないため)。
      if (focusRoot !== null && activeCellIds.get(focusRoot) !== cellId) {
        return;
      }
      const cell = findElementById(focusRoot, cellId);
      const show =
        cell !== null &&
        focusRoot !== null &&
        focusRoot.contains(getActiveElement(focusRoot)) &&
        cell.classList.contains('ssg-body-cell--invalid') &&
        (cell.getAttribute(TOOLTIP_ATTRIBUTE) ?? '') !== '';
      if (!show) {
        hideActivatedTooltip(focusRoot);
        return;
      }
      if (currentTarget !== cell) {
        hideTooltip();
        showTooltipFor(cell);
      }
      if (currentTarget === cell) {
        activatedTarget = cell;
        activatedFocusRoot = focusRoot;
      }
    });
  });
  return () => {
    if (frameId !== 0) {
      cancelAnimationFrame(frameId);
    }
  };
}

// 追加(1.17.0 の実アプリの点検 HF1-06 / HF3-05 / HF6-01): フォーカスのある要素の文言をすぐ出します(見出しのフィルター欄の
//   読めない式の書き方の例。これまではマウスを乗せ直したときだけ出て、打っている人には見えなかった)。グリッドの外へフォーカスが
//   移る・押す・スクロール・Escape・文言が消えると閉じます(アクティブセルの検査 NG のツールチップと同じ扱い)。
export function revealTooltip(target: Element): void {
  if (refCount === 0 || (target.getAttribute(TOOLTIP_ATTRIBUTE) ?? '') === '') {
    return;
  }
  if (currentTarget !== target) {
    hideTooltip();
    showTooltipFor(target);
  }
  if (currentTarget === target) {
    activatedTarget = target;
    activatedFocusRoot = target.closest('.ssg-shell');
  }
}

// 追加(1.0.1 / AP-35): アクティブセルのために出したツールチップを閉じます(編集を始めた / 検査 NG でないセルへ移った)。
//   ホバーで出したツールチップはそのままです。focusRoot を渡したら、そのグリッドのために出したものだけを閉じます。
//   変更(1.0.2 / RV-D2): そのグリッドのアクティブセルの控えも消します(押し直しで出し直さない)。
export function hideActiveCellTooltip(focusRoot?: Element | null): void {
  if (focusRoot) {
    activeCellIds.delete(focusRoot);
  }
  hideActivatedTooltip(focusRoot);
}

function hideActivatedTooltip(focusRoot?: Element | null): void {
  if (activatedTarget === null || (focusRoot !== undefined && focusRoot !== activatedFocusRoot)) {
    return;
  }
  if (currentTarget === activatedTarget) {
    hideTooltip();
  }
  activatedTarget = null;
  activatedFocusRoot = null;
}

// root はグリッドの要素です(Shadow root の中なら、その Shadow root にもリスナーを付ける)。
export function acquireTooltipController(
  slot?: GridResolvedSlot,
  root?: Element | null,
): TooltipController {
  refCount += 1;
  if (refCount === 1) {
    installListeners(window, WINDOW_LISTENERS);
  }
  const shadowRoot = getShadowRoot(root);
  if (shadowRoot !== null) {
    retainShadowRoot(shadowRoot);
  }
  let disposed = false;
  const setSlot = (next: GridResolvedSlot | undefined) => {
    tooltipSlot = next;
    if (tooltipEl !== null) {
      syncTooltipSlot(tooltipEl);
    }
  };
  setSlot(slot);
  const dispose = () => {
    if (disposed) {
      return;
    }
    disposed = true;
    if (shadowRoot !== null) {
      releaseShadowRoot(shadowRoot);
    }
    refCount -= 1;
    if (refCount === 0) {
      uninstallListeners(window, WINDOW_LISTENERS);
      clearShowTimer();
      stopWatchingTarget();
      currentTarget = null;
      activatedTarget = null;
      activatedFocusRoot = null;
      if (tooltipEl !== null) {
        tooltipEl.remove();
        tooltipEl = null;
      }
    }
  };
  return { setSlot, dispose };
}