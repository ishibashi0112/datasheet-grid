// 主な機能を有効にした表のハイドレーション(警告を出さない)。
import { expect, it } from 'vitest';
import { hydrateFixture, stubMatchMedia } from './hydrate';

it('警告を出さずにサーバーの要素を使う', async () => {
  stubMatchMedia([]);
  const { container, serverRoot, logs } = await hydrateFixture('features');
  expect(logs).toEqual([]);
  expect(container.querySelector('.ssg-root')).toBe(serverRoot);
  expect(container.textContent).toContain('"a" を含む');
  // 列のグループの段の器(jsdom は大きさが 0 なので列は描かない = 列見出しと同じ)と、その下の列見出しの行の番号。
  expect(container.querySelectorAll('.ssg-root .ssg-col-group-block').length).toBeGreaterThan(0);
  expect(container.querySelector('.ssg-root .ssg-header-row')?.getAttribute('aria-rowindex')).toBe('2');
});