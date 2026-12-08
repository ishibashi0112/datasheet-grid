// 追加(1.18.0 / 右クリックの標準の項目): セルの近くに数秒だけ出す短い案内です(メニューの「貼り付け」でクリップボードを読めなかった
//   ときの「クリップボードを読めませんでした。Ctrl+V で貼り付けてください」)。React 版・Solid 版で共有するため、描画の仕組みを
//   通さずにグリッドの器(.ssg-shell)の末尾へ要素を 1 つ足します(フレームワークは自分の作っていない子を消さない)。
//   - role="status" の要素は空で足してから次のフレームで文を入れます(足すと同時に文が入った読み上げの領域は読まれないことがある)。
//   - 同じ器で続けて出したら同じ要素を使い、時間を数え直します。消えた後は要素ごと外します。
const NOTICE_CLASS = 'ssg-grid-notice';
const DEFAULT_DURATION_MS = 4000;
const GAP = 4;
// 器の中に収めるための見積もり(1 行の案内の高さと、横に置ける幅。CSS の max-width と同じ)。
const ESTIMATED_HEIGHT = 30;
const ESTIMATED_WIDTH = 320;

const timers = /* @__PURE__ */ new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();

export const showGridNotice = (
  root: HTMLElement,
  anchor: HTMLElement | null,
  text: string,
  durationMs = DEFAULT_DURATION_MS,
): void => {
  const doc = root.ownerDocument;
  let notice: HTMLElement | null = null;
  for (const child of Array.from(root.children)) {
    if (child instanceof HTMLElement && child.classList.contains(NOTICE_CLASS)) {
      notice = child;
      break;
    }
  }
  if (notice === null) {
    notice = doc.createElement('div');
    notice.className = NOTICE_CLASS;
    notice.setAttribute('role', 'status');
    notice.setAttribute('aria-live', 'polite');
    root.appendChild(notice);
  }
  // 置く所: セルの下(下に入らなければ上。描かれていなければ器の左上)。器の中に収めます(器は overflow: hidden)。
  const rootRect = root.getBoundingClientRect();
  const rect = anchor?.getBoundingClientRect() ?? null;
  let top = rect === null ? GAP : rect.bottom - rootRect.top + GAP;
  if (rect !== null && top + ESTIMATED_HEIGHT > rootRect.height) {
    top = rect.top - rootRect.top - GAP - ESTIMATED_HEIGHT;
  }
  const left = rect === null ? GAP : Math.min(rect.left - rootRect.left, rootRect.width - ESTIMATED_WIDTH);
  notice.style.top = `${Math.max(0, Math.round(top))}px`;
  notice.style.left = `${Math.max(0, Math.round(left))}px`;
  notice.textContent = '';
  const target = notice;
  const raf = doc.defaultView?.requestAnimationFrame ?? ((callback: FrameRequestCallback) => setTimeout(() => callback(0), 0));
  raf(() => {
    target.textContent = text;
  });
  const previous = timers.get(root);
  if (previous !== undefined) {
    clearTimeout(previous);
  }
  timers.set(
    root,
    setTimeout(() => {
      timers.delete(root);
      target.remove();
    }, durationMs),
  );
};