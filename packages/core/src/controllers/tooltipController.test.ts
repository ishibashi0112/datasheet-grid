// 追加(非依存化 ③-1): tooltipController の DOM テストです(React 非依存で acquire / dispose を直接呼ぶ)。
//   hooks/useGridTooltip.test.ts(hook 経由の回帰テスト)と対になり、こちらはコントローラの
//   ライフサイクル(refCount / 二重 dispose)とスロット反映を固定します。
// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  acquireTooltipController,
  hideActiveCellTooltip,
  revealTooltip,
  scheduleActiveCellTooltip,
} from './tooltipController';

const findTooltip = () => document.querySelector<HTMLElement>('.ssg-tooltip');
const isVisible = () =>
  findTooltip()?.classList.contains('ssg-tooltip--visible') === true;

describe('tooltipController', () => {
  let target: HTMLButtonElement;

  beforeEach(() => {
    vi.useFakeTimers();
    target = document.createElement('button');
    target.setAttribute('data-ssg-tooltip', 'ヒント');
    document.body.appendChild(target);
  });

  afterEach(() => {
    vi.useRealTimers();
    target.remove();
  });

  it('pointerover → 遅延後に表示、pointerout で非表示、dispose で要素撤去', () => {
    const controller = acquireTooltipController();
    target.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
    expect(isVisible()).toBe(false);
    vi.advanceTimersByTime(400);
    expect(isVisible()).toBe(true);
    expect(findTooltip()?.textContent).toBe('ヒント');

    target.dispatchEvent(new PointerEvent('pointerout', { bubbles: true }));
    expect(isVisible()).toBe(false);

    controller.dispose();
    expect(findTooltip()).toBeNull();
    // dispose 後はリスナーも外れている(表示されない)。
    target.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
    vi.advanceTimersByTime(400);
    expect(findTooltip()).toBeNull();
  });

  it('複数の参照で共有し、最後の dispose まで撤去しない(二重 dispose は no-op)', () => {
    const a = acquireTooltipController();
    const b = acquireTooltipController();
    target.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
    vi.advanceTimersByTime(400);
    expect(isVisible()).toBe(true);

    a.dispose();
    a.dispose();
    expect(findTooltip()).not.toBeNull();
    // まだ b が生きているので表示系は動く。
    target.dispatchEvent(new PointerEvent('pointerout', { bubbles: true }));
    expect(isVisible()).toBe(false);

    b.dispose();
    expect(findTooltip()).toBeNull();
  });

  it('setSlot で共有要素へ className / style を反映し、差し替え時は前回分を外す', () => {
    const controller = acquireTooltipController({
      className: 'x-tip',
      style: { '--x-gap': '4px' },
    });
    target.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
    vi.advanceTimersByTime(400);
    const el = findTooltip();
    expect(el?.classList.contains('x-tip')).toBe(true);
    expect(el?.style.getPropertyValue('--x-gap')).toBe('4px');

    controller.setSlot({ className: 'y-tip' });
    expect(el?.classList.contains('x-tip')).toBe(false);
    expect(el?.classList.contains('y-tip')).toBe(true);
    expect(el?.style.getPropertyValue('--x-gap')).toBe('');
    // 基底クラスと表示状態は保持される。
    expect(el?.classList.contains('ssg-tooltip')).toBe(true);
    expect(isVisible()).toBe(true);
    controller.dispose();
  });

  it('Escape / pointerdown で非表示、文言が空なら表示しない', () => {
    const controller = acquireTooltipController();
    target.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
    vi.advanceTimersByTime(400);
    expect(isVisible()).toBe(true);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(isVisible()).toBe(false);

    target.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
    // ウォームアップ内なので即時表示。
    expect(isVisible()).toBe(true);
    window.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    expect(isVisible()).toBe(false);

    const empty = document.createElement('span');
    empty.setAttribute('data-ssg-tooltip', '');
    document.body.appendChild(empty);
    empty.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
    vi.advanceTimersByTime(1000);
    expect(isVisible()).toBe(false);
    empty.remove();
    controller.dispose();
  });

  // 追加(M-12 fix): ボタンを押したままの pointerover(ドラッグ / 範囲選択中)では表示しない。
  it('ボタンを押したままの pointerover では表示しない', () => {
    const controller = acquireTooltipController();
    target.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, buttons: 1 }));
    vi.advanceTimersByTime(400);
    expect(isVisible()).toBe(false);
    target.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, buttons: 0 }));
    vi.advanceTimersByTime(400);
    expect(isVisible()).toBe(true);
    controller.dispose();
  });

  // 追加(audit C-10): 表示待ちの間に対象が DOM から外れたら(再描画での差し替え)表示しない。
  it('表示待ちの間に対象が DOM から外れたら表示しない', () => {
    const controller = acquireTooltipController();
    // 直前のテストの表示によるウォームアップ(即時表示)を抜けてから始めます。
    vi.setSystemTime(Date.now() + 60_000);
    target.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
    target.remove();
    vi.advanceTimersByTime(400);
    expect(isVisible()).toBe(false);
    controller.dispose();
  });

  // 追加(1.0 前の最終チェック FC-27): 表示中に対象が DOM から外れたら閉じる(外れた要素からは pointerout が来ない)。
  it('表示中に対象が DOM から外れたら次のフレームで閉じる', () => {
    const controller = acquireTooltipController();
    vi.setSystemTime(Date.now() + 60_000);
    target.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
    vi.advanceTimersByTime(400);
    expect(isVisible()).toBe(true);
    target.remove();
    vi.advanceTimersByTime(50);
    expect(isVisible()).toBe(false);
    controller.dispose();
  });

  // 追加(見直し): overflow マーカーに値があればその文言を出す(合計行の「平均 482.1」)。切れていなければ出さない。
  it('overflow マーカーの値を文言にし、切れていないときは出さない', () => {
    const controller = acquireTooltipController();
    const cell = document.createElement('span');
    cell.setAttribute('data-ssg-tooltip-overflow', '平均 482.125');
    cell.textContent = '平均482.125';
    document.body.appendChild(cell);
    let scrollWidth = 50;
    Object.defineProperty(cell, 'scrollWidth', { get: () => scrollWidth, configurable: true });
    Object.defineProperty(cell, 'clientWidth', { value: 50, configurable: true });
    cell.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
    vi.advanceTimersByTime(400);
    expect(isVisible()).toBe(false);
    cell.dispatchEvent(new PointerEvent('pointerout', { bubbles: true }));
    scrollWidth = 80;
    cell.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
    vi.advanceTimersByTime(400);
    expect(isVisible()).toBe(true);
    expect(findTooltip()?.textContent).toBe('平均 482.125');
    cell.remove();
    controller.dispose();
  });

  it('切れていない overflow マーカーの中では、外側の対象(メモやエラーのあるセル)の文言を出す(1.11.0)', () => {
    const controller = acquireTooltipController();
    const cell = document.createElement('div');
    cell.setAttribute('data-ssg-tooltip', '要確認');
    const chips = document.createElement('span');
    chips.setAttribute('data-ssg-tooltip-overflow', 'TypeScript、Rust');
    cell.appendChild(chips);
    document.body.appendChild(cell);
    Object.defineProperty(chips, 'scrollWidth', { value: 50, configurable: true });
    Object.defineProperty(chips, 'clientWidth', { value: 50, configurable: true });
    chips.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
    vi.advanceTimersByTime(400);
    expect(isVisible()).toBe(true);
    expect(findTooltip()?.textContent).toBe('要確認');
    cell.remove();
    controller.dispose();
  });

  it('切れているマーカーでも、同じセルに文言があればその文言を出す(1.11.0 の点検 ED3-01)', () => {
    const controller = acquireTooltipController();
    const cell = document.createElement('div');
    cell.className = 'ssg-body-cell';
    cell.setAttribute('data-ssg-tooltip', 'タグは 1 つまでです');
    const chips = document.createElement('span');
    chips.setAttribute('data-ssg-tooltip-overflow', 'TypeScript、Rust');
    cell.appendChild(chips);
    document.body.appendChild(cell);
    Object.defineProperty(chips, 'scrollWidth', { value: 80, configurable: true });
    Object.defineProperty(chips, 'clientWidth', { value: 50, configurable: true });
    chips.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
    vi.advanceTimersByTime(400);
    expect(findTooltip()?.textContent).toBe('タグは 1 つまでです');
    // 文言が無いセルなら切れたチップの名前。
    cell.removeAttribute('data-ssg-tooltip');
    chips.dispatchEvent(new PointerEvent('pointerout', { bubbles: true }));
    chips.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
    vi.advanceTimersByTime(400);
    expect(findTooltip()?.textContent).toBe('TypeScript、Rust');
    cell.remove();
    controller.dispose();
  });
});

// 追加(1.0.1 / 2026-11-09 実アプリの総点検 AP-35): アクティブセルが検査 NG のセルならメッセージをすぐ出す。
describe('アクティブセルのツールチップ(AP-35)', () => {
  let root: HTMLDivElement;
  let cell: HTMLDivElement;
  let outside: HTMLButtonElement;

  beforeEach(() => {
    vi.useFakeTimers();
    root = document.createElement('div');
    root.tabIndex = 0;
    cell = document.createElement('div');
    cell.id = 'active-cell';
    cell.className = 'ssg-body-cell ssg-body-cell--invalid';
    cell.setAttribute('data-ssg-tooltip', '20 以上');
    root.appendChild(cell);
    outside = document.createElement('button');
    document.body.append(root, outside);
    root.focus();
  });

  afterEach(() => {
    vi.useRealTimers();
    root.remove();
    outside.remove();
  });

  it('グリッドがフォーカスを持つとき、2 フレーム後にすぐ出す。タップの指を離しても閉じず、マウスで外へ出たら閉じる', () => {
    const controller = acquireTooltipController();
    scheduleActiveCellTooltip('active-cell', root);
    expect(isVisible()).toBe(false);
    vi.advanceTimersByTime(100);
    expect(isVisible()).toBe(true);
    expect(findTooltip()?.textContent).toBe('20 以上');
    cell.dispatchEvent(new PointerEvent('pointerout', { bubbles: true, pointerType: 'touch' }));
    expect(isVisible()).toBe(true);
    cell.dispatchEvent(new PointerEvent('pointerout', { bubbles: true, pointerType: 'mouse' }));
    expect(isVisible()).toBe(false);
    controller.dispose();
  });

  // 1.0.1 の確かめ直し(L): 同じセルをもう一度タップするとツールチップが閉じ、その後は出なかった。
  it('同じセルをもう一度タップしても閉じない。マウスで押したとき・別の所をタップしたときは閉じる', () => {
    const controller = acquireTooltipController();
    scheduleActiveCellTooltip('active-cell', root);
    vi.advanceTimersByTime(100);
    expect(isVisible()).toBe(true);
    cell.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }));
    expect(isVisible()).toBe(true);
    outside.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }));
    expect(isVisible()).toBe(false);

    scheduleActiveCellTooltip('active-cell', root);
    vi.advanceTimersByTime(100);
    expect(isVisible()).toBe(true);
    cell.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }));
    expect(isVisible()).toBe(false);
    controller.dispose();
  });

  it('グリッドの外へフォーカスが移ったら閉じる', () => {
    const controller = acquireTooltipController();
    scheduleActiveCellTooltip('active-cell', root);
    vi.advanceTimersByTime(100);
    expect(isVisible()).toBe(true);
    outside.focus();
    expect(isVisible()).toBe(false);
    controller.dispose();
  });

  it('検査 NG でないセル・フォーカスが無いとき・取り消したときは出さない', () => {
    const controller = acquireTooltipController();
    cell.classList.remove('ssg-body-cell--invalid');
    scheduleActiveCellTooltip('active-cell', root);
    vi.advanceTimersByTime(100);
    expect(isVisible()).toBe(false);

    cell.classList.add('ssg-body-cell--invalid');
    outside.focus();
    scheduleActiveCellTooltip('active-cell', root);
    vi.advanceTimersByTime(100);
    expect(isVisible()).toBe(false);

    root.focus();
    const cancel = scheduleActiveCellTooltip('active-cell', root);
    cancel();
    vi.advanceTimersByTime(100);
    expect(isVisible()).toBe(false);
    controller.dispose();
  });

  it('hideActiveCellTooltip は自分のグリッドのために出したものだけを閉じる', () => {
    const controller = acquireTooltipController();
    scheduleActiveCellTooltip('active-cell', root);
    vi.advanceTimersByTime(100);
    hideActiveCellTooltip(document.createElement('div'));
    expect(isVisible()).toBe(true);
    hideActiveCellTooltip(root);
    expect(isVisible()).toBe(false);
    controller.dispose();
  });

  // 追加(1.0.2 / 2026-11-09 実アプリの総点検 RV-D2): Escape / ホイールで閉じた後、同じアクティブセルを押し直しても出なかった。
  it('閉じた後に同じアクティブセルを押し直したら出し直す。編集を始めた(hideActiveCellTooltip)後は出さない(RV-D2)', () => {
    root.classList.add('ssg-shell');
    const controller = acquireTooltipController();
    const press = (target: Element) => {
      target.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }));
      target.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'mouse' }));
    };
    scheduleActiveCellTooltip('active-cell', root);
    vi.advanceTimersByTime(100);
    expect(isVisible()).toBe(true);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(isVisible()).toBe(false);
    press(cell);
    vi.advanceTimersByTime(100);
    expect(isVisible()).toBe(true);

    // 押し直して待っている間に編集を始めたら(アクティブセルの控えが消えたら)出さない。
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    press(cell);
    hideActiveCellTooltip(root);
    vi.advanceTimersByTime(100);
    expect(isVisible()).toBe(false);
    // 控えが消えた後(アクティブセルが無い / 編集中)の押し直しでも出さない。
    press(cell);
    vi.advanceTimersByTime(100);
    expect(isVisible()).toBe(false);
    controller.dispose();
  });

  it('コントローラが無い(どのグリッドもマウントしていない)ときは何もしない', () => {
    scheduleActiveCellTooltip('active-cell', root);
    vi.advanceTimersByTime(100);
    expect(findTooltip()).toBeNull();
  });
});

// 追加(1.17.0 の実アプリの点検 HF1-06 / HF3-05 / HF6-01): 見出しのフィルター欄の読めない式の例をフォーカスのある間すぐ出す。
describe('revealTooltip(1.17.0)', () => {
  let shell: HTMLDivElement;
  let input: HTMLInputElement;

  beforeEach(() => {
    vi.useFakeTimers();
    shell = document.createElement('div');
    shell.className = 'ssg-shell';
    input = document.createElement('input');
    input.setAttribute('data-ssg-tooltip', '例: >1000');
    shell.appendChild(input);
    document.body.appendChild(shell);
    input.focus();
  });

  afterEach(() => {
    vi.useRealTimers();
    shell.remove();
  });

  it('すぐ出し、文言が消えたら次のフレームで閉じる。コントローラが無い・文言が無いときは出さない', () => {
    revealTooltip(input);
    expect(findTooltip()).toBeNull();
    const controller = acquireTooltipController();
    input.setAttribute('data-ssg-tooltip', '');
    revealTooltip(input);
    expect(isVisible()).toBe(false);
    input.setAttribute('data-ssg-tooltip', '例: >1000');
    revealTooltip(input);
    expect(isVisible()).toBe(true);
    expect(findTooltip()?.textContent).toBe('例: >1000');
    // 打ち直して読めるようになった(文言が消えた)。
    input.removeAttribute('data-ssg-tooltip');
    vi.advanceTimersByTime(50);
    expect(isVisible()).toBe(false);
    controller.dispose();
  });
});
