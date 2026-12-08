// 追加(1.18.0): 描いたセルの要素を行のキーと列のキーで探します(メモの画面と貼り付けの案内を置く基準)。行は 3 ペインに分かれるので、
//   行の要素を行のキーで探してから列のキーのセルを探します。展開行のカードの中の入れ子のグリッドは見ません。描かれていなければ null。
import type { GridRowKey } from '../model/gridTypes.unbound';

export const findBodyCellElement = (root: HTMLElement, rowKey: GridRowKey, columnKey: string): HTMLElement | null => {
  const key = String(rowKey);
  for (const row of Array.from(root.querySelectorAll<HTMLElement>('.ssg-body-row[data-row-key]'))) {
    if (row.getAttribute('data-row-key') !== key || row.closest('[data-ssg-detail]') !== null) {
      continue;
    }
    for (const cell of Array.from(row.querySelectorAll<HTMLElement>('.ssg-body-cell[data-ssg-col-key]'))) {
      if (cell.getAttribute('data-ssg-col-key') === columnKey) {
        return cell;
      }
    }
  }
  return null;
};