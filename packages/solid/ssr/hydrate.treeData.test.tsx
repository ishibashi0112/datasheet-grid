// ツリーデータ(1.9.0)の表のハイドレーション(サーバーと同じ木の行で、警告を出さない。開閉の印はハイドレーションの後に効く)。
import { expect, it } from 'vitest';
import { fireEvent } from '@solidjs/testing-library';
import { hydrateFixture, stubMatchMedia } from './hydrate';

it('警告を出さずにサーバーの要素を使い、閉じた行は閉じたまま、印で開ける', async () => {
  stubMatchMedia([]);
  const { container, serverRoot, logs } = await hydrateFixture('treeData');
  expect(logs).toEqual([]);
  expect(container.querySelector('.ssg-root')).toBe(serverRoot);
  expect(container.querySelector('[role="treegrid"]')).not.toBeNull();
  const keys = () =>
    Array.from(container.querySelectorAll('[data-pane="left"].ssg-body-row'), (row) => row.getAttribute('data-row-key'));
  expect(keys()).toEqual(['a', 'b', 'c', 'c1']);
  const toggle = container.querySelector<HTMLElement>('[data-pane="left"].ssg-body-row[data-row-key="b"] .ssg-tree-toggle');
  expect(toggle?.getAttribute('aria-expanded')).toBe('false');
  fireEvent.click(toggle!);
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(keys()).toEqual(['a', 'b', 'b1', 'c', 'c1']);
});
