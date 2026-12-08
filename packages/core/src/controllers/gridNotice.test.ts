// 追加(1.18.0 / 右クリックの標準の項目): セルの近くに数秒だけ出す短い案内のテストです。
// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { showGridNotice } from './gridNotice';

const rectOf = (left: number, top: number, width: number, height: number) =>
  ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top }) as DOMRect;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => setTimeout(() => cb(0), 0));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

const setup = () => {
  const root = document.createElement('div');
  root.getBoundingClientRect = () => rectOf(100, 100, 600, 400);
  document.body.appendChild(root);
  const anchor = document.createElement('div');
  root.appendChild(anchor);
  return { root, anchor };
};

describe('showGridNotice', () => {
  it('器の末尾に role="status" の要素を足し、次のフレームで文を入れ、時間がたったら外す', () => {
    const { root, anchor } = setup();
    anchor.getBoundingClientRect = () => rectOf(150, 160, 80, 24);
    showGridNotice(root, anchor, '読めませんでした', 1000);
    const notice = root.querySelector<HTMLElement>('.ssg-grid-notice');
    expect(notice?.getAttribute('role')).toBe('status');
    expect(notice?.getAttribute('aria-live')).toBe('polite');
    expect(notice?.textContent).toBe('');
    vi.advanceTimersByTime(0);
    expect(notice?.textContent).toBe('読めませんでした');
    // セルの下(器の中の位置)。
    expect(notice?.style.top).toBe('88px');
    expect(notice?.style.left).toBe('50px');
    vi.advanceTimersByTime(1000);
    expect(root.querySelector('.ssg-grid-notice')).toBeNull();
  });

  it('続けて出したら同じ要素を使い、時間を数え直す。下に入らなければセルの上、描かれていなければ左上', () => {
    const { root, anchor } = setup();
    anchor.getBoundingClientRect = () => rectOf(150, 480, 80, 24);
    showGridNotice(root, anchor, '1 回目', 1000);
    vi.advanceTimersByTime(800);
    showGridNotice(root, null, '2 回目', 1000);
    vi.advanceTimersByTime(0);
    const notices = root.querySelectorAll<HTMLElement>('.ssg-grid-notice');
    expect(notices).toHaveLength(1);
    expect(notices[0]?.textContent).toBe('2 回目');
    expect(notices[0]?.style.top).toBe('4px');
    vi.advanceTimersByTime(800);
    expect(root.querySelector('.ssg-grid-notice')).not.toBeNull();
    vi.advanceTimersByTime(300);
    expect(root.querySelector('.ssg-grid-notice')).toBeNull();
    // 下に入らないセル(器の下端の近く)は上に置く。
    showGridNotice(root, anchor, '上', 1000);
    expect(root.querySelector<HTMLElement>('.ssg-grid-notice')?.style.top).toBe(`${480 - 100 - 4 - 30}px`);
  });
});