// 追加(1.18.0 / 画面で書けるメモ): メモの画面のコントローラのテストです(配置・キー・外を押す・スクロール・IME)。
// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createNoteEditorController, NOTE_EDITOR_WIDTH, type NoteEditorTarget } from './noteEditorController';

let frames: FrameRequestCallback[] = [];
const flushFrames = () => {
  const pending = frames;
  frames = [];
  for (const frame of pending) {
    frame(0);
  }
};

beforeEach(() => {
  frames = [];
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    frames.push(cb);
    return frames.length;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

const target = (overrides: Partial<NoteEditorTarget> = {}): NoteEditorTarget => ({
  rowKey: 1,
  columnKey: 'name',
  cell: { row: 0, col: 0 },
  readOnly: false,
  original: '',
  cellLabel: 'A1',
  ...overrides,
});

const anchorAt = (rect: { left: number; top: number; width: number; height: number }) => {
  const el = document.createElement('div');
  el.getBoundingClientRect = () =>
    ({ ...rect, right: rect.left + rect.width, bottom: rect.top + rect.height, x: rect.left, y: rect.top }) as DOMRect;
  document.body.appendChild(el);
  return el;
};

// 描いたパネル(入力欄 + ボタン)を作り、コントローラの ref へ渡します。
const mountPanel = (controller: ReturnType<typeof createNoteEditorController>, value: string) => {
  const panel = document.createElement('div');
  const input = document.createElement('textarea');
  input.value = value;
  const save = document.createElement('button');
  const close = document.createElement('button');
  panel.append(input, save, close);
  document.body.appendChild(panel);
  controller.panelRef.current = panel;
  controller.inputRef.current = input;
  return { panel, input, save, close };
};

const setup = () => {
  const root = document.createElement('div');
  root.tabIndex = -1;
  document.body.appendChild(root);
  const commit = vi.fn();
  const controller = createNoteEditorController();
  controller.update({ gridRootRef: { current: root }, commit });
  return { root, commit, controller };
};

describe('noteEditorController', () => {
  it('セルの右に上をそろえて置き、右に収まらなければ左へ、次のフレームで入力欄へフォーカス(文の終わり)', () => {
    const { controller } = setup();
    controller.open(target({ original: 'abc' }), anchorAt({ left: 100, top: 50, width: 80, height: 24 }));
    expect(controller.getSnapshot().layout).toMatchObject({ top: 50, left: 184, width: NOTE_EDITOR_WIDTH });
    const { input } = mountPanel(controller, 'abc');
    flushFrames();
    expect(document.activeElement).toBe(input);
    expect(input.selectionStart).toBe(3);

    controller.cancel();
    // jsdom の既定の幅は 1024px。右の端のセルは左へ。
    controller.open(target(), anchorAt({ left: 900, top: 50, width: 80, height: 24 }));
    expect(controller.getSnapshot().layout?.left).toBe(900 - 4 - NOTE_EDITOR_WIDTH);
  });

  it('Ctrl+Enter で保存して閉じ、Esc は書かずに閉じる(どちらもグリッドへフォーカスを戻す)', () => {
    const { controller, commit, root } = setup();
    controller.open(target({ original: '前' }), null);
    const { input } = mountPanel(controller, '後');
    flushFrames();
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }));
    expect(commit).toHaveBeenCalledWith(expect.objectContaining({ rowKey: 1, columnKey: 'name' }), '後');
    expect(controller.isOpen()).toBe(false);
    flushFrames();
    expect(document.activeElement).toBe(root);

    commit.mockClear();
    controller.open(target({ original: '前' }), null);
    const second = mountPanel(controller, '書きかけ');
    flushFrames();
    second.input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(commit).not.toHaveBeenCalled();
    expect(controller.isOpen()).toBe(false);
  });

  it('IME の変換中の Enter / Esc は見ない。ただの Enter は改行(閉じない)', () => {
    const { controller, commit } = setup();
    controller.open(target(), null);
    const { input } = mountPanel(controller, 'x');
    flushFrames();
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', isComposing: true, bubbles: true }));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, isComposing: true, bubbles: true }));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(controller.isOpen()).toBe(true);
    expect(commit).not.toHaveBeenCalled();
  });

  it('外を押したら・グリッドの中がスクロールしたら、変えていれば保存して閉じる(入力欄の中・グリッドの外のスクロールでは閉じない)', () => {
    const { controller, commit, root } = setup();
    controller.open(target({ original: 'a' }), null);
    const { input } = mountPanel(controller, 'b');
    // window の capture で受けるので、パネルの中の要素の scroll は target が入力欄(閉じない)。
    input.dispatchEvent(new Event('scroll'));
    expect(controller.isOpen()).toBe(true);
    // ページ(グリッドの外)のスクロールではセルについていく(閉じない)。
    document.body.dispatchEvent(new Event('scroll', { bubbles: true }));
    expect(controller.isOpen()).toBe(true);
    expect(commit).not.toHaveBeenCalled();
    root.dispatchEvent(new Event('scroll', { bubbles: true }));
    expect(controller.isOpen()).toBe(false);
    expect(commit).toHaveBeenCalledWith(expect.anything(), 'b');

    commit.mockClear();
    controller.open(target({ original: 'a' }), null);
    mountPanel(controller, 'a');
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    expect(controller.isOpen()).toBe(false);
    // 変えていなければ書かない。
    expect(commit).not.toHaveBeenCalled();
  });

  it('グリッドの外のスクロールでは、セルの今の位置へ置き直す', () => {
    const { controller } = setup();
    const anchor = anchorAt({ left: 100, top: 50, width: 80, height: 24 });
    controller.open(target(), anchor);
    mountPanel(controller, '');
    expect(controller.getSnapshot().layout).toMatchObject({ top: 50, left: 184 });
    anchor.getBoundingClientRect = () => ({ left: 100, top: 20, right: 180, bottom: 44, width: 80, height: 24, x: 100, y: 20 }) as DOMRect;
    document.dispatchEvent(new Event('scroll'));
    expect(controller.isOpen()).toBe(true);
    expect(controller.getSnapshot().layout).toMatchObject({ top: 20, left: 184 });
  });

  it('空白だけで保存するとメモを消す(空の文)。削除は空の文で書く。読むだけは書かない', () => {
    const { controller, commit } = setup();
    controller.open(target({ original: 'a' }), null);
    mountPanel(controller, '   ');
    controller.save();
    expect(commit).toHaveBeenCalledWith(expect.anything(), '');

    commit.mockClear();
    controller.open(target({ original: 'a' }), null);
    mountPanel(controller, 'a');
    controller.remove();
    expect(commit).toHaveBeenCalledWith(expect.anything(), '');

    commit.mockClear();
    controller.open(target({ original: 'a', readOnly: true }), null);
    mountPanel(controller, 'b');
    controller.save();
    controller.open(target({ original: 'a', readOnly: true }), null);
    controller.remove();
    expect(commit).not.toHaveBeenCalled();
  });

  it('Tab はパネルの中を回る', () => {
    const { controller } = setup();
    controller.open(target(), null);
    const { input, save, close } = mountPanel(controller, '');
    flushFrames();
    close.focus();
    close.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    expect(document.activeElement).toBe(input);
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true }));
    expect(document.activeElement).toBe(close);
    close.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true }));
    expect(document.activeElement).toBe(save);
  });

  it('部品が後から描かれたとき(読み込みが開いた後に終わった)は panelMounted で入力欄へフォーカスを移す(フォーカスが中にあれば動かさない)', () => {
    const { controller } = setup();
    controller.open(target({ original: 'abc' }), anchorAt({ left: 10, top: 10, width: 100, height: 24 }));
    // 開いた次のフレームでは部品がまだ無い(入力欄が無いので何もしない)。
    flushFrames();
    const { input, save } = mountPanel(controller, 'abc');
    controller.panelMounted();
    expect(document.activeElement).toBe(input);
    expect(input.selectionStart).toBe(3);
    save.focus();
    controller.panelMounted();
    expect(document.activeElement).toBe(save);
  });

  it('入力欄へフォーカスが移る前にグリッドで打ったキーはグリッドへ渡さず、移したときに文の終わりへ足す(MN6-01)', () => {
    const { root, controller, commit } = setup();
    const gridKeys = vi.fn();
    root.addEventListener('keydown', gridKeys);
    root.focus();
    controller.open(target({ original: 'memo' }), anchorAt({ left: 100, top: 50, width: 80, height: 24 }));
    const press = (key: string, init: KeyboardEventInit = {}) => {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
      root.dispatchEvent(event);
      return event;
    };
    expect(press('c').defaultPrevented).toBe(true);
    press('x');
    press('Backspace');
    press('h');
    press('Shift');
    press('K', { shiftKey: true });
    press('Delete');
    press('v', { ctrlKey: true });
    expect(gridKeys).toHaveBeenCalledTimes(1); // 修飾キーだけの Shift
    // 部品が後から描かれた(読み込み)→ そのときに足す。
    flushFrames();
    const { input } = mountPanel(controller, 'memo');
    controller.panelMounted();
    expect(document.activeElement).toBe(input);
    expect(input.value).toBe('memochK');
    expect(input.selectionStart).toBe(7);
    // フォーカスが移った後のキーは入力欄のもの(控えない)。
    const after = new KeyboardEvent('keydown', { key: 'z', bubbles: true, cancelable: true });
    input.dispatchEvent(after);
    expect(after.defaultPrevented).toBe(false);
    controller.save();
    expect(commit).toHaveBeenCalledWith(expect.objectContaining({ rowKey: 1 }), 'memochK');
  });
});