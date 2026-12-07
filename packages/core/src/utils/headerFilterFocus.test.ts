// 追加(1.17.0 / 見出しのフィルター欄): 欄の要素の探し方と、表へ戻るときのキャレットの後片付け。
// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';

import { findHeaderFilterFocusTarget, releaseHeaderFilterCaret } from './headerFilterFocus';

afterEach(() => {
  document.body.innerHTML = '';
});

const build = () => {
  const root = document.createElement('div');
  root.innerHTML = [
    '<div data-ssg-header-filter-key="qty"><span><select class="ssg-header-filter-operator-select"></select></span><input data-ssg-header-filter-primary="" /></div>',
    '<div data-ssg-header-filter-key="name"><input data-ssg-header-filter-primary="" /></div>',
    '<div class="ssg-body-cell" tabindex="0">a</div>',
  ].join('');
  document.body.appendChild(root);
  return root;
};

describe('findHeaderFilterFocusTarget', () => {
  it('欄・条件のボタン(無い欄は欄そのもの)・無い列は null', () => {
    const root = build();
    expect(findHeaderFilterFocusTarget(root, 'qty')?.tagName).toBe('INPUT');
    expect(findHeaderFilterFocusTarget(root, 'qty', 'operator')?.tagName).toBe('SELECT');
    expect(findHeaderFilterFocusTarget(root, 'name', 'operator')?.tagName).toBe('INPUT');
    expect(findHeaderFilterFocusTarget(root, 'missing')).toBeNull();
    expect(findHeaderFilterFocusTarget(null, 'qty')).toBeNull();
  });
});

describe('releaseHeaderFilterCaret', () => {
  it('選択が欄の中にあるときだけ外す', () => {
    const root = build();
    const selection = document.getSelection()!;
    const nameCell = root.querySelector('[data-ssg-header-filter-key="name"]')!;
    selection.removeAllRanges();
    selection.selectAllChildren(nameCell);
    releaseHeaderFilterCaret(root);
    expect(selection.rangeCount).toBe(0);

    const body = root.querySelector('.ssg-body-cell')!;
    selection.selectAllChildren(body);
    releaseHeaderFilterCaret(root);
    expect(selection.rangeCount).toBe(1);
    releaseHeaderFilterCaret(null);
    expect(selection.rangeCount).toBe(1);
  });
});