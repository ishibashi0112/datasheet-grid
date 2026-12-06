// 追加(1.15.0 の実アプリの点検 PG4-03): ページ送りの ‹ / › で端のページへ移ると、押したボタンが無効になってフォーカスが body へ
//   落ちていました(キーボードで続けて操作できない)。押した後の描画で押したボタンが無効になっていたら、今のページの番号のボタン
//   (狭い表で隠れていれば反対の矢印)へフォーカスを移します。React 版と Solid 版のページ送りで共用します。
import { getActiveElement } from './shadowDom';

const isShown = (element: HTMLElement): boolean => element.getClientRects().length > 0;

// from = 押した矢印('prev' / 'next')。押した直後(ページを替える前)に呼び、次のフレームで確かめます。
export const keepPagerFocus = (nav: HTMLElement | null | undefined, from: 'prev' | 'next'): void => {
  if (!nav || typeof requestAnimationFrame === 'undefined') {
    return;
  }
  requestAnimationFrame(() => {
    if (!nav.isConnected) {
      return;
    }
    const arrow = nav.querySelector<HTMLButtonElement>(`.ssg-pager-button--${from}`);
    if (!arrow || !arrow.disabled) {
      return;
    }
    // ほかの所へフォーカスが移っていたら(押した後に別の所を押した)動かしません。
    const active = getActiveElement(nav);
    if (active !== null && active !== arrow && active !== nav.ownerDocument.body) {
      return;
    }
    const current = nav.querySelector<HTMLButtonElement>('.ssg-pager-button[aria-current="page"]');
    const opposite = nav.querySelector<HTMLButtonElement>(`.ssg-pager-button--${from === 'prev' ? 'next' : 'prev'}`);
    const target = current && isShown(current) ? current : opposite && !opposite.disabled ? opposite : null;
    target?.focus();
  });
};