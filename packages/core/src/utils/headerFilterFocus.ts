// 追加(1.17.0 / 見出しのフィルター欄): 欄の要素を探す・表へ戻るときの後片付けです(React 版と Solid 版のシェルで共有)。
import { isInsideDetailCardOf } from '../logic/detailRow';

// 列の欄の要素(part 'operator' は条件のボタン。ボタンの無い欄は欄そのもの)。入れ子の表(展開行のカードの中)の欄は除きます。
export const findHeaderFilterFocusTarget = (
  root: HTMLElement | null,
  columnKey: string,
  part: 'field' | 'operator' = 'field',
): HTMLElement | null => {
  if (!root) {
    return null;
  }
  const cell = Array.from(root.querySelectorAll<HTMLElement>('[data-ssg-header-filter-key]')).find(
    (element) => element.dataset.ssgHeaderFilterKey === columnKey && !isInsideDetailCardOf(root, element),
  );
  if (!cell) {
    return null;
  }
  const operator = part === 'operator' ? cell.querySelector<HTMLElement>('.ssg-header-filter-operator-select') : null;
  return operator ?? cell.querySelector<HTMLElement>('[data-ssg-header-filter-primary]');
};

// 欄から表へフォーカスを移す前に、欄の中に残った文字の選択(キャレット)を外します。
//   入力欄から div へ focus() で移っても、文書の選択は入力欄の中に残り、IME や insertText(Playwright の keyboard.type の
//   日本語)の文字が表ではなく最後の欄へ入って、その列の条件を書き換えていた(1.17.0 の実アプリの点検 HF5-01)。
export const releaseHeaderFilterCaret = (root: HTMLElement | null): void => {
  const selection = root?.ownerDocument.getSelection() ?? null;
  if (root === null || selection === null || selection.rangeCount === 0) {
    return;
  }
  const anchor = selection.anchorNode;
  const element = anchor instanceof Element ? anchor : (anchor?.parentElement ?? null);
  if (element !== null && root.contains(element) && element.closest('[data-ssg-header-filter-key]') !== null) {
    selection.removeAllRanges();
  }
};
