// 追加(1.11.0 / 複数選択): 複数選択のエディタの状態とキーの扱いのテストです(DOM 非依存)。候補を押すと印が切り替わるだけ・
//   Space は検索の無い列ではいつも、検索のある列では ↑ ↓ の後だけ印の切り替え・Enter で確定・Esc で取り消し・フォーカスが外れたら
//   確定・Backspace で最後の値を外す・loadOptions を固定します。
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GridSelectEditorOption } from '../model/gridTypes.unbound';
import { createMultiSelectEditorController, type MultiSelectEditorInit } from './multiSelectEditorController';
import { SELECT_SEARCH_DEBOUNCE_MS } from './searchSelectEditorController';

const OPTIONS: GridSelectEditorOption[] = [
  { value: 'ts', label: 'TypeScript' },
  { value: 'go', label: 'Go' },
  { value: 'rs', label: 'Rust' },
  { value: 'py', label: 'Python' },
];

const key = (name: string, extra: Partial<{ shiftKey: boolean; ctrlKey: boolean; altKey: boolean; metaKey: boolean }> = {}) => ({
  key: name,
  shiftKey: false,
  ctrlKey: false,
  altKey: false,
  metaKey: false,
  preventDefault: vi.fn(),
  ...extra,
});

const setup = (overrides: Partial<MultiSelectEditorInit> = {}) => {
  const onCommit = vi.fn<MultiSelectEditorInit['onCommit']>();
  const onCancel = vi.fn();
  const controller = createMultiSelectEditorController({
    options: OPTIONS,
    value: ['rs'],
    initialText: undefined,
    search: false,
    onCommit,
    onCancel,
    ...overrides,
  });
  const detach = controller.attach();
  const snapshot = () => controller.getSnapshot();
  const highlighted = () => {
    const { results, highlight } = snapshot();
    return results[highlight]?.option.value;
  };
  return { controller, onCommit, onCancel, detach, snapshot, highlighted };
};

describe('開いたとき', () => {
  it('今の値に印、ハイライトは最初の選んだ候補。null / 候補に無い値も扱う', () => {
    const { snapshot, highlighted } = setup();
    expect(snapshot().selected).toEqual(['rs']);
    expect(snapshot().chips).toEqual([{ value: 'rs', label: 'Rust' }]);
    expect(highlighted()).toBe('rs');
    expect(setup({ value: null }).snapshot().selected).toEqual([]);
    expect(setup({ value: ['x', 'go'] }).snapshot().chips).toEqual([
      { value: 'go', label: 'Go' },
      { value: 'x', label: 'x' },
    ]);
  });

  it('印字キーで開いたとき: 検索のある列はその文字で絞り、無い列はその文字の候補へハイライト', () => {
    const searching = setup({ search: true, initialText: 'py' });
    expect(searching.snapshot()).toMatchObject({ text: 'py', filtered: true });
    expect(searching.highlighted()).toBe('py');
    const plain = setup({ initialText: 'g' });
    expect(plain.snapshot().text).toBe('');
    expect(plain.highlighted()).toBe('go');
  });
});

describe('検索の無い列', () => {
  it('↓ で動かし Space で印を切り替え、Enter で候補の並びの順の配列を確定する', () => {
    const { controller, onCommit, snapshot } = setup();
    controller.keyDown(key('Home'), undefined);
    const space = key(' ');
    expect(controller.keyDown(space, undefined)).toBe(true);
    expect(space.preventDefault).toHaveBeenCalled();
    expect(snapshot().selected).toEqual(['ts', 'rs']);
    controller.keyDown(key('Enter'), undefined);
    expect(onCommit).toHaveBeenLastCalledWith(['ts', 'rs'], 'down');
  });

  it('候補を押すと印が切り替わるだけで確定しない。Tab は確定して左右へ', () => {
    const { controller, onCommit, snapshot, highlighted } = setup();
    controller.toggle(1);
    expect(highlighted()).toBe('go');
    controller.toggle(2);
    expect(snapshot().selected).toEqual(['go']);
    expect(onCommit).not.toHaveBeenCalled();
    controller.keyDown(key('Tab', { shiftKey: true }), undefined);
    expect(onCommit).toHaveBeenLastCalledWith(['go'], 'left');
  });

  it('印を変えずに確定すると開いたときの値のまま(書かない判断は呼ぶ側の中身の比較)', () => {
    const value = ['rs', 'ts'];
    const { controller, onCommit } = setup({ value });
    controller.keyDown(key('Enter'), 'right');
    expect(onCommit.mock.calls[0]![0]).toBe(value);
    expect(onCommit.mock.calls[0]![1]).toBe('right');
  });

  it('Space と矢印キーでタイプアヘッドの文字を忘れる(続けて打った頭文字で選べる。1.11.0 の点検 ED2-01)', () => {
    const { controller, snapshot, highlighted } = setup({ value: [] });
    controller.keyDown(key('g'), undefined);
    expect(highlighted()).toBe('go');
    controller.keyDown(key(' '), undefined);
    controller.keyDown(key('p'), undefined);
    expect(highlighted()).toBe('py');
    controller.keyDown(key(' '), undefined);
    expect(snapshot().selected).toEqual(['go', 'py']);
  });

  it('印字キーはタイプアヘッド、Escape は取り消し', () => {
    const { controller, onCancel, highlighted } = setup();
    controller.keyDown(key('p'), undefined);
    expect(highlighted()).toBe('py');
    controller.keyDown(key('Escape'), undefined);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('Backspace は最後の値の印を外し、チップの × はその値を外す', () => {
    const { controller, snapshot } = setup({ value: ['ts', 'go', 'rs'] });
    controller.keyDown(key('Backspace'), undefined);
    expect(snapshot().selected).toEqual(['ts', 'go']);
    controller.remove('ts');
    expect(snapshot().selected).toEqual(['go']);
    expect(snapshot().chips).toEqual([{ value: 'go', label: 'Go' }]);
  });

  it('修飾キーの付いた Space は割り当てない', () => {
    const { controller, snapshot } = setup();
    expect(controller.keyDown(key(' ', { ctrlKey: true }), undefined)).toBe(false);
    expect(snapshot().selected).toEqual(['rs']);
  });
});

describe('検索のある列', () => {
  it('打った直後の Space は文字(割り当てない)、↑ ↓ で動かした後は印の切り替え、打つとまた文字に戻る', () => {
    const { controller, snapshot } = setup({ search: true, value: [] });
    expect(controller.keyDown(key(' '), undefined)).toBe(false);
    controller.keyDown(key('ArrowDown'), undefined);
    expect(controller.keyDown(key(' '), undefined)).toBe(true);
    expect(snapshot().selected).toEqual(['go']);
    controller.input('ru', false);
    expect(controller.keyDown(key(' '), undefined)).toBe(false);
    expect(snapshot().selected).toEqual(['go']);
  });

  it('打った文字で絞り、Enter は打った文字を書かずに選んだ値を確定する', () => {
    const { controller, onCommit, snapshot } = setup({ search: true, value: ['ts'] });
    controller.input('ru', false);
    expect(snapshot().results.map((result) => result.option.value)).toEqual(['rs']);
    controller.toggle(0);
    controller.keyDown(key('Enter'), undefined);
    expect(onCommit).toHaveBeenLastCalledWith(['ts', 'rs'], 'down');
  });

  it('打った文字があるときの Enter は、ハイライトの候補に印が無ければ足して文字を消す(閉じない。1.11.0 の点検 ED4-02)', () => {
    const { controller, onCommit, snapshot } = setup({ search: true, value: ['ts'] });
    controller.input('pyt', false);
    expect(snapshot().results.map((result) => result.option.value)).toEqual(['py']);
    controller.keyDown(key('Enter'), undefined);
    expect(onCommit).not.toHaveBeenCalled();
    expect(snapshot()).toMatchObject({ selected: ['ts', 'py'], text: '', filtered: false });
    // 打った文字が無ければ確定。
    controller.keyDown(key('Enter'), undefined);
    expect(onCommit).toHaveBeenLastCalledWith(['ts', 'py'], 'down');
  });

  it('IME の変換中は絞らない。打った文字があるときの Backspace は文字を消すだけ(割り当てない)', () => {
    const { controller, snapshot } = setup({ search: true });
    controller.input('ぱ', true);
    expect(snapshot()).toMatchObject({ text: 'ぱ', filtered: false });
    expect(controller.keyDown(key('Backspace'), undefined)).toBe(false);
    expect(snapshot().selected).toEqual(['rs']);
  });

  it('Home / End は入力欄のカーソルに任せる', () => {
    const { controller } = setup({ search: true });
    expect(controller.keyDown(key('Home'), undefined)).toBe(false);
  });
});

describe('フォーカスが外れたとき・表から外れたとき', () => {
  it('フォーカスが外れたら確定し、検査で拒まれたら取り消す', () => {
    const { controller, onCommit, onCancel } = setup();
    controller.toggle(0);
    controller.blur();
    expect(onCommit).toHaveBeenLastCalledWith(['ts', 'rs'], undefined);
    expect(onCancel).not.toHaveBeenCalled();
    const rejected = setup({ onCommit: () => ({ status: 'rejected', message: 'NG' }) });
    rejected.controller.blur();
    expect(rejected.onCancel).toHaveBeenCalledTimes(1);
  });

  it('flush は印を変えていたときだけ書く', () => {
    const { controller, onCommit } = setup();
    controller.flush();
    expect(onCommit).not.toHaveBeenCalled();
    controller.toggle(1);
    controller.flush();
    expect(onCommit).toHaveBeenLastCalledWith(['go', 'rs'], undefined);
  });

  it('valueToCommit は Ctrl / ⌘ + Enter の一括入力に渡す値', () => {
    const { controller } = setup();
    controller.toggle(3);
    expect(controller.valueToCommit()).toEqual(['rs', 'py']);
  });
});

describe('loadOptions', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('開いたときに 1 回、打つと待ってから呼び、取得した候補の名前をチップに使う', async () => {
    const load = vi.fn(async (text: string) => [
      { value: 'rs', label: 'Rust 言語' },
      { value: `${text}-1`, label: `${text} の候補` },
    ]);
    const { controller, snapshot } = setup({ search: true, load });
    expect(load).toHaveBeenCalledTimes(1);
    expect(snapshot().status).toBe('loading');
    await vi.runAllTimersAsync();
    expect(snapshot().status).toBe('ready');
    expect(snapshot().chips).toEqual([{ value: 'rs', label: 'Rust 言語' }]);
    controller.input('k', false);
    expect(snapshot().status).toBe('loading');
    expect(load).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(SELECT_SEARCH_DEBOUNCE_MS);
    expect(load).toHaveBeenLastCalledWith('k', expect.any(AbortSignal));
    expect(snapshot().results.map((result) => result.option.value)).toEqual(['rs', 'k-1']);
    controller.toggle(1);
    expect(snapshot().chips).toEqual([
      { value: 'rs', label: 'Rust 言語' },
      { value: 'k-1', label: 'k の候補' },
    ]);
  });

  it('失敗は error と再試行。打った文字があるときの Enter は確定ではなく再試行', async () => {
    let fail = true;
    const load = vi.fn(async () => {
      if (fail) {
        throw new Error('落ちた');
      }
      return OPTIONS;
    });
    const { controller, onCommit, snapshot } = setup({ search: true, load, initialText: 'r' });
    await vi.runAllTimersAsync();
    expect(snapshot()).toMatchObject({ status: 'error', errorMessage: '落ちた' });
    fail = false;
    controller.keyDown(key('Enter'), undefined);
    expect(onCommit).not.toHaveBeenCalled();
    await vi.runAllTimersAsync();
    expect(snapshot().status).toBe('ready');
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('外すと取得を中断し、遅れて届いた応答は捨てる', async () => {
    let signal: AbortSignal | undefined;
    const load = vi.fn((_text: string, received: AbortSignal) => {
      signal = received;
      return new Promise<GridSelectEditorOption[]>(() => {});
    });
    const { detach } = setup({ search: true, load });
    detach();
    expect(signal?.aborted).toBe(true);
  });
});