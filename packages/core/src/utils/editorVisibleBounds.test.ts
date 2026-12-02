// 追加(1.0.2 / 2026-11-09 実アプリの総点検 A-09 / B-05): エディタの部品を見えている範囲へ収めるずらし量。
// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';

import { isEditorOutOfView, resolveEditorVisibleX, resolveShiftIntoView, withAnchorVisibility } from './editorVisibleBounds';

const rect = (left: number, width: number) =>
  ({ left, right: left + width, top: 0, bottom: 20, width, height: 20, x: left, y: 0, toJSON: () => ({}) }) as DOMRect;

const setRect = (element: Element, left: number, width: number) => {
  element.getBoundingClientRect = () => rect(left, width);
};

// .ssg-scroll-container > [左ペイン, .ssg-center-pane > 部品, 右ペイン] を組む(clientWidth は幅のまま)。
const build = (target: { left: number; width: number }, withPanes = true) => {
  const container = document.createElement('div');
  container.className = 'ssg-scroll-container';
  Object.defineProperty(container, 'clientWidth', { value: 1000 });
  setRect(container, 0, 1000);
  const leftPane = document.createElement('div');
  setRect(leftPane, 0, 100);
  const center = document.createElement('div');
  center.className = 'ssg-center-pane';
  const rightPane = document.createElement('div');
  setRect(rightPane, 880, 120);
  const element = document.createElement('div');
  setRect(element, target.left, target.width);
  center.append(element);
  container.append(...(withPanes ? [leftPane, center, rightPane] : [center]));
  document.body.append(container);
  return element;
};

afterEach(() => {
  document.body.innerHTML = '';
});

describe('resolveShiftIntoView', () => {
  it('右の固定ペインの下へはみ出す分だけ左へずらす(4px の余白を残す)', () => {
    const element = build({ left: 800, width: 150 });
    expect(resolveEditorVisibleX(element)).toEqual({ left: 100, right: 880 });
    expect(resolveShiftIntoView(element)).toBe(800 + 150 - 876);
  });

  it('収まっていればずらさない', () => {
    expect(resolveShiftIntoView(build({ left: 300, width: 150 }))).toBe(0);
  });

  it('左の固定ペインの端を越えてはずらさない', () => {
    expect(resolveShiftIntoView(build({ left: 120, width: 900 }))).toBe(20);
  });

  it('固定ペインが無ければスクロールの枠の右端まで', () => {
    expect(resolveShiftIntoView(build({ left: 900, width: 150 }, false))).toBe(900 + 150 - 996);
  });

  it('グリッドの外(枠が無い)や大きさの無い環境ではずらさない', () => {
    const lone = document.createElement('div');
    document.body.append(lone);
    expect(resolveShiftIntoView(lone)).toBe(0);
  });
});

// 追加(1.7.0 / 実アプリの点検 S6-07・S1-05・S4-10): セルがスクロールで見えている範囲から外れたら select の一覧を隠す。
describe('isEditorOutOfView / withAnchorVisibility', () => {
  const box = (top: number, height: number, left = 200, width = 120) =>
    ({ left, right: left + width, top, bottom: top + height, width, height, x: left, y: top, toJSON: () => ({}) }) as DOMRect;
  // 枠(top 0・高さ 400)の中に見出しの行(下端 30)と合計行(上端 370)を置き、その中のセルの位置を変える。
  const buildY = (cellTop: number) => {
    const container = document.createElement('div');
    container.className = 'ssg-scroll-container';
    Object.defineProperty(container, 'clientHeight', { value: 400 });
    Object.defineProperty(container, 'clientWidth', { value: 1000 });
    container.getBoundingClientRect = () => box(0, 400, 0, 1000);
    const header = document.createElement('div');
    header.className = 'ssg-header-row';
    header.getBoundingClientRect = () => box(0, 30, 0, 1000);
    const total = document.createElement('div');
    total.className = 'ssg-total-row';
    total.getBoundingClientRect = () => box(370, 30, 0, 1000);
    const center = document.createElement('div');
    center.className = 'ssg-center-pane';
    const element = document.createElement('input');
    element.getBoundingClientRect = () => box(cellTop, 28);
    center.append(element);
    container.append(header, center, total);
    document.body.append(container);
    return element;
  };

  it('見出しの行より上・合計行より下へ出たら外れた、少しでも見えていれば外れていない', () => {
    expect(isEditorOutOfView(buildY(100))).toBe(false);
    expect(isEditorOutOfView(buildY(10))).toBe(false);
    expect(isEditorOutOfView(buildY(0))).toBe(true);
    expect(isEditorOutOfView(buildY(360))).toBe(false);
    expect(isEditorOutOfView(buildY(372))).toBe(true);
  });

  it('withAnchorVisibility は外れたときだけ hidden を足す', () => {
    const placement = { left: 0, top: 0, width: 240, maxHeight: 200 };
    expect(withAnchorVisibility(buildY(100), placement)).toBe(placement);
    expect(withAnchorVisibility(buildY(-40), placement)).toEqual({ ...placement, hidden: true });
  });

  it('枠の無い環境(大きさの無い jsdom)では外れていない', () => {
    const element = document.createElement('input');
    document.body.append(element);
    expect(isEditorOutOfView(element)).toBe(false);
  });

  // 追加(1.11.0 の実アプリの点検 ED6-05): installJsdomLayoutStubs のようにすべての要素が同じ矩形のときは、見えている帯の
  //   高さが 0 になる(見出しの行の下端 = 枠の下端)。判断せずに外れていないとする。
  it('見えている帯の高さが 0 以下(すべてが同じ矩形のスタブ)なら外れていない', () => {
    const container = document.createElement('div');
    container.className = 'ssg-scroll-container';
    Object.defineProperty(container, 'clientHeight', { value: 400 });
    Object.defineProperty(container, 'clientWidth', { value: 1000 });
    const header = document.createElement('div');
    header.className = 'ssg-header-row';
    const element = document.createElement('input');
    for (const node of [container, header, element]) {
      node.getBoundingClientRect = () => box(0, 400, 0, 1000);
    }
    container.append(header, element);
    document.body.append(container);
    expect(isEditorOutOfView(element)).toBe(false);
  });
});