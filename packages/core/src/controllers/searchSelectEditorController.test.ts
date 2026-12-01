// 追加(1.7.0 / 検索できる選択エディタ): 検索できる選択エディタの状態とキーの扱いのテストです(DOM 非依存)。
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GridSelectEditorOption } from '../model/gridTypes.unbound';
import {
  createSearchSelectEditorController,
  SELECT_SEARCH_DEBOUNCE_MS,
  type SearchSelectEditorInit,
} from './searchSelectEditorController';

const OPTIONS: GridSelectEditorOption[] = [
  { value: 'tokyo', label: '東京商事', searchText: 'とうきょう' },
  { value: 'osaka', label: '大阪商事', searchText: 'おおさか' },
  { value: 'center', label: '商事センター' },
];

const key = (name: string, shiftKey = false) => ({ key: name, shiftKey, preventDefault: vi.fn() });

const setup = (overrides: Partial<SearchSelectEditorInit> = {}) => {
  const onCommit = vi.fn();
  const onCancel = vi.fn();
  const controller = createSearchSelectEditorController({
    options: OPTIONS,
    value: 'osaka',
    initialText: undefined,
    allowFreeText: false,
    onCommit,
    onCancel,
    ...overrides,
  });
  const detach = controller.attach();
  const labels = () => controller.getSnapshot().results.map((result) => result.option.label);
  const highlighted = () => {
    const { results, highlight } = controller.getSnapshot();
    return results[highlight]?.option.label;
  };
  return { controller, onCommit, onCancel, detach, labels, highlighted };
};

describe('開いたとき', () => {
  it('F2 / Enter / ダブルクリック: 今の値の名前を出し、一覧は全件で今の値をハイライト', () => {
    const { controller, labels, highlighted } = setup();
    expect(controller.getSnapshot().text).toBe('大阪商事');
    expect(labels()).toEqual(['東京商事', '大阪商事', '商事センター']);
    expect(highlighted()).toBe('大阪商事');
    expect(controller.getSnapshot().filtered).toBe(false);
  });

  it('印字キー / IME の確定(initialText): その文字で絞った状態から', () => {
    const { controller, labels, highlighted } = setup({ initialText: '商' });
    expect(controller.getSnapshot().text).toBe('商');
    expect(labels()).toEqual(['商事センター', '東京商事', '大阪商事']);
    expect(highlighted()).toBe('商事センター');
    expect(controller.getSnapshot().filtered).toBe(true);
  });

  it('今の値が候補に無ければ displayText(列の表示の文字)、それも無ければ値そのもの', () => {
    expect(setup({ value: 'X-1', displayText: 'X社' }).controller.getSnapshot().text).toBe('X社');
    expect(setup({ value: 'X-1' }).controller.getSnapshot().text).toBe('X-1');
  });
});

describe('打って絞る', () => {
  it('候補だけの列は 1 件目をハイライト、Enter で確定(候補を添える)', () => {
    const { controller, onCommit, highlighted } = setup();
    controller.input('おおさか', false);
    expect(highlighted()).toBe('大阪商事');
    controller.keyDown(key('Enter'), undefined);
    expect(onCommit).toHaveBeenCalledWith('osaka', 'down', OPTIONS[1]);
  });

  it('Tab は右、Shift+Tab は左へ動く確定', () => {
    const { controller, onCommit } = setup();
    controller.input('東京', false);
    controller.keyDown(key('Tab'), undefined);
    expect(onCommit).toHaveBeenLastCalledWith('tokyo', 'right', OPTIONS[0]);
    controller.keyDown(key('Tab', true), undefined);
    expect(onCommit).toHaveBeenLastCalledWith('tokyo', 'left', OPTIONS[0]);
  });

  it('enterMove に従う(none は動かない確定)', () => {
    const { controller, onCommit } = setup();
    controller.keyDown(key('Enter'), 'none');
    expect(onCommit).toHaveBeenCalledWith('osaka', undefined, OPTIONS[1]);
  });

  it('文字を消して空にすると開いたときと同じ(今の値をハイライト)', () => {
    const { controller, labels, highlighted } = setup();
    controller.input('東', false);
    expect(labels()).toEqual(['東京商事']);
    controller.input('', false);
    expect(labels()).toHaveLength(3);
    expect(highlighted()).toBe('大阪商事');
  });

  it('↓ / ↑ / PageDown / PageUp でハイライトを動かす(端で止まる = 今までの select と同じ)', () => {
    const { controller, highlighted } = setup({ value: 'tokyo' });
    controller.keyDown(key('ArrowDown'), undefined);
    expect(highlighted()).toBe('大阪商事');
    controller.keyDown(key('ArrowUp'), undefined);
    controller.keyDown(key('ArrowUp'), undefined);
    expect(highlighted()).toBe('東京商事');
    controller.keyDown(key('PageDown'), undefined);
    expect(highlighted()).toBe('商事センター');
    controller.keyDown(key('ArrowDown'), undefined);
    expect(highlighted()).toBe('商事センター');
    controller.keyDown(key('PageUp'), undefined);
    expect(highlighted()).toBe('東京商事');
  });

  it('0 件の候補だけの列: Enter は何もしない(開いたまま)、Escape は取り消し', () => {
    const { controller, onCommit, onCancel } = setup();
    controller.input('名古屋', false);
    expect(controller.getSnapshot().results).toHaveLength(0);
    const enter = key('Enter');
    expect(controller.keyDown(enter, undefined)).toBe(true);
    expect(enter.preventDefault).toHaveBeenCalled();
    expect(onCommit).not.toHaveBeenCalled();
    controller.keyDown(key('Escape'), undefined);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('割り当てていないキーは false(preventDefault しない)', () => {
    const { controller } = setup();
    const event = key('ArrowLeft');
    expect(controller.keyDown(event, undefined)).toBe(false);
    expect(event.preventDefault).not.toHaveBeenCalled();
  });

  it('IME の変換中の文字では絞らず、確定したときに絞る', () => {
    const { controller, labels } = setup();
    controller.input('おお', true);
    expect(controller.getSnapshot().text).toBe('おお');
    expect(labels()).toHaveLength(3);
    controller.input('大阪', false);
    expect(labels()).toEqual(['大阪商事']);
  });

  it('打っていない Enter は今の値のまま(候補を添える = 書く側が変わらない確定として扱う)', () => {
    const { controller, onCommit } = setup();
    controller.keyDown(key('Enter'), undefined);
    expect(onCommit).toHaveBeenCalledWith('osaka', 'down', OPTIONS[1]);
  });

  it('一覧の候補を押すと方向なしで確定、ポインタを乗せるとハイライト', () => {
    const { controller, onCommit, highlighted } = setup();
    controller.hover(2);
    expect(highlighted()).toBe('商事センター');
    controller.choose(0);
    expect(onCommit).toHaveBeenCalledWith('tokyo', undefined, OPTIONS[0]);
  });

  it('フォーカスが外れたら取り消し(候補だけの列)', () => {
    const { controller, onCancel, onCommit } = setup();
    controller.input('東京', false);
    controller.blur();
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('行で決まる候補が変わったら絞り直す', () => {
    const { controller, labels } = setup();
    controller.input('商事', false);
    controller.setOptions([OPTIONS[0]!]);
    expect(labels()).toEqual(['東京商事']);
  });

  // 追加(レビュー): options を関数で書くと描くたびに新しい配列になる。中身が同じなら ↓ で選んだハイライトを保ち、中身が
  //   変わってもハイライトしていた候補が残ればそこを保つ。
  it('描き直しで同じ中身の新しい配列が来ても、↓ で選んだハイライトを保つ', () => {
    const { controller, highlighted } = setup();
    controller.input('商事', false);
    // 先頭一致の「商事センター」が 1 件目、↓ で途中一致の「東京商事」。
    controller.keyDown(key('ArrowDown'), undefined);
    expect(highlighted()).toBe('東京商事');
    controller.setOptions([...OPTIONS]);
    expect(highlighted()).toBe('東京商事');
    controller.setOptions(OPTIONS.map((option) => ({ ...option })));
    expect(highlighted()).toBe('東京商事');
  });

  it('今の値が一覧に無いとき、開いたままの Enter は今の値のまま(1 件目へ書き換えない)', () => {
    const { controller, onCommit } = setup({ value: 'nagoya', displayText: '名古屋商事' });
    expect(controller.getSnapshot().text).toBe('名古屋商事');
    expect(controller.getSnapshot().highlight).toBe(-1);
    controller.keyDown(key('Enter'), undefined);
    expect(onCommit).toHaveBeenCalledWith('nagoya', 'down');
    // ↓ で候補へ入れば、その候補を確定する。
    const next = setup({ value: 'nagoya' });
    next.controller.keyDown(key('ArrowDown'), undefined);
    expect(next.highlighted()).toBe('東京商事');
  });
});

describe('allowFreeText(打った文字も入れられる)', () => {
  it('打つとハイライトは無し、Enter は打った文字を確定(候補は添えない)', () => {
    const { controller, onCommit } = setup({ allowFreeText: true });
    controller.input('名古屋商事', false);
    expect(controller.getSnapshot().highlight).toBe(-1);
    controller.keyDown(key('Enter'), undefined);
    expect(onCommit).toHaveBeenCalledWith('名古屋商事', 'down');
  });

  it('↓ で候補へ入り、一番上で ↑ を押すと無しへ戻る', () => {
    const { controller, onCommit, highlighted } = setup({ allowFreeText: true });
    controller.input('商事', false);
    controller.keyDown(key('ArrowDown'), undefined);
    expect(highlighted()).toBe('商事センター');
    controller.keyDown(key('ArrowUp'), undefined);
    expect(controller.getSnapshot().highlight).toBe(-1);
    controller.keyDown(key('ArrowDown'), undefined);
    controller.keyDown(key('Enter'), undefined);
    expect(onCommit).toHaveBeenCalledWith('center', 'down', OPTIONS[2]);
  });

  it('名前と同じ文字を打ち切ったらその候補を選んだのと同じ', () => {
    const { controller, onCommit } = setup({ allowFreeText: true });
    // 空白と全角・半角の違いは同じとみなす。
    controller.input('大阪 商事', false);
    controller.keyDown(key('Enter'), undefined);
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith('osaka', 'down', OPTIONS[1]);
  });

  // 追加(レビュー): 検査で拒まれたら取り消し(フォーカスは外へ移っているので、エディタを開いたまま残さない)。
  it('フォーカスが外れたときの確定が検査で拒まれたら取り消し', () => {
    const onCommit = vi.fn(() => ({ status: 'rejected' as const, message: 'NG' }));
    const { controller, onCancel } = setup({ allowFreeText: true, initialText: 'zz', onCommit });
    controller.blur();
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('フォーカスが外れたら打った文字を確定、打っていなければ取り消し', () => {
    const first = setup({ allowFreeText: true });
    first.controller.input('新しい会社', false);
    first.controller.blur();
    expect(first.onCommit).toHaveBeenCalledWith('新しい会社', undefined);
    const second = setup({ allowFreeText: true });
    second.controller.blur();
    expect(second.onCancel).toHaveBeenCalledTimes(1);
    expect(second.onCommit).not.toHaveBeenCalled();
  });

  it('flush(行が表から外れた): 打っていたときだけ打った文字を確定', () => {
    const { controller, onCommit } = setup({ allowFreeText: true });
    controller.flush();
    expect(onCommit).not.toHaveBeenCalled();
    controller.input('名古屋', false);
    controller.flush();
    expect(onCommit).toHaveBeenCalledWith('名古屋', undefined);
  });

  // 追加(実アプリの点検 S4-08): 打った文字を全部消して確定したら空を書く(今の値の候補へハイライトを戻さない)。
  it('打った文字を全部消したらハイライトせず、確定で空を書く', () => {
    const { controller, onCommit } = setup({ allowFreeText: true });
    controller.input('', false);
    expect(controller.getSnapshot().highlight).toBe(-1);
    controller.keyDown(key('Enter'), undefined);
    expect(onCommit).toHaveBeenCalledWith('', 'down');
  });

  it('開いたときの一覧は今の値の候補をハイライト(今の値が候補に無ければ無し)', () => {
    expect(setup({ allowFreeText: true }).highlighted()).toBe('大阪商事');
    expect(setup({ allowFreeText: true, value: '自由な値' }).controller.getSnapshot().highlight).toBe(-1);
  });
});

describe('loadOptions(サーバーから候補を取る)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const deferred = () => {
    let resolve!: (value: readonly GridSelectEditorOption[]) => void;
    let reject!: (reason: unknown) => void;
    const promise = new Promise<readonly GridSelectEditorOption[]>((ok, ng) => {
      resolve = ok;
      reject = ng;
    });
    return { promise, resolve, reject };
  };

  it('開いたときに空の文字で 1 回、打つたびに 200ms 待ってから(前の要求は中断)', async () => {
    const calls: { query: string; signal: AbortSignal }[] = [];
    const load = vi.fn((query: string, signal: AbortSignal) => {
      calls.push({ query, signal });
      return Promise.resolve(OPTIONS.filter((option) => option.label.includes(query)));
    });
    const { controller, labels } = setup({ load });
    expect(controller.getSnapshot().status).toBe('loading');
    expect(calls.map((call) => call.query)).toEqual(['']);
    await vi.advanceTimersByTimeAsync(0);
    expect(labels()).toEqual(['東京商事', '大阪商事', '商事センター']);
    expect(controller.getSnapshot().status).toBe('ready');
    controller.input('大', false);
    controller.input('大阪', false);
    expect(controller.getSnapshot().status).toBe('loading');
    // 取り直している間は前の一覧を見せたまま、ハイライトは外す。
    expect(labels()).toHaveLength(3);
    expect(controller.getSnapshot().highlight).toBe(-1);
    await vi.advanceTimersByTimeAsync(SELECT_SEARCH_DEBOUNCE_MS - 1);
    expect(load).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(calls.map((call) => call.query)).toEqual(['', '大阪']);
    expect(labels()).toEqual(['大阪商事']);
  });

  it('古い応答は捨てる(後から届いても一覧を変えない)', async () => {
    const first = deferred();
    const second = deferred();
    const pending = [first, second];
    const signals: AbortSignal[] = [];
    const load = vi.fn((_query: string, signal: AbortSignal) => {
      signals.push(signal);
      return pending.shift()!.promise;
    });
    const { controller, labels } = setup({ load });
    controller.input('東', false);
    await vi.advanceTimersByTimeAsync(SELECT_SEARCH_DEBOUNCE_MS);
    expect(signals[0]?.aborted).toBe(true);
    second.resolve([OPTIONS[0]!]);
    await vi.advanceTimersByTimeAsync(0);
    first.resolve(OPTIONS);
    await vi.advanceTimersByTimeAsync(0);
    expect(labels()).toEqual(['東京商事']);
  });

  // 追加(レビュー): 打ち直した時点で前の文字の要求を中断する。待っている間に前の文字の応答が届いても一覧とハイライトは入らず、
  //   取得中の Enter は新しい文字の一覧の 1 件目で確定する。
  it('待っている間に前の文字の応答が届いても使わない(取得中の Enter は新しい文字の結果で確定)', async () => {
    const answers = new Map<string, ReturnType<typeof deferred>>();
    const signals = new Map<string, AbortSignal>();
    const load = vi.fn((query: string, signal: AbortSignal) => {
      const answer = deferred();
      answers.set(query, answer);
      signals.set(query, signal);
      return answer.promise;
    });
    const { controller, onCommit, labels } = setup({ load });
    answers.get('')!.resolve(OPTIONS);
    await vi.advanceTimersByTimeAsync(0);
    controller.input('大', false);
    await vi.advanceTimersByTimeAsync(SELECT_SEARCH_DEBOUNCE_MS);
    expect(load).toHaveBeenLastCalledWith('大', expect.anything());
    controller.input('大阪', false);
    expect(signals.get('大')?.aborted).toBe(true);
    answers.get('大')!.resolve([OPTIONS[1]!, OPTIONS[2]!]);
    await vi.advanceTimersByTimeAsync(0);
    expect(controller.getSnapshot().status).toBe('loading');
    expect(controller.getSnapshot().highlight).toBe(-1);
    expect(labels()).toHaveLength(3);
    controller.keyDown(key('Enter'), undefined);
    expect(onCommit).not.toHaveBeenCalled();
    expect(load).toHaveBeenLastCalledWith('大阪', expect.anything());
    answers.get('大阪')!.resolve([OPTIONS[1]!]);
    await vi.advanceTimersByTimeAsync(0);
    expect(onCommit).toHaveBeenCalledWith('osaka', 'down', OPTIONS[1]);
  });

  it('開いたまま(打つ前)の取得中の Enter は待たずに今の値のまま', async () => {
    const answer = deferred();
    const load = vi.fn(() => answer.promise);
    const { controller, onCommit } = setup({ load, value: 'W-999', displayText: '第9倉庫' });
    controller.keyDown(key('Enter'), undefined);
    expect(onCommit).toHaveBeenCalledWith('W-999', 'down');
    answer.resolve([{ value: 'W-001', label: '第1倉庫' }]);
    await vi.advanceTimersByTimeAsync(0);
    expect(onCommit).toHaveBeenCalledTimes(1);
  });

  it('失敗は status error(retry で同じ文字を取り直す)', async () => {
    let fail = true;
    const load = vi.fn(() => (fail ? Promise.reject(new Error('timeout')) : Promise.resolve(OPTIONS)));
    const { controller, labels } = setup({ load });
    await vi.advanceTimersByTimeAsync(0);
    expect(controller.getSnapshot().status).toBe('error');
    expect(controller.getSnapshot().errorMessage).toBe('timeout');
    fail = false;
    controller.retry();
    await vi.advanceTimersByTimeAsync(0);
    expect(controller.getSnapshot().status).toBe('ready');
    expect(labels()).toHaveLength(3);
  });

  it('候補だけの列で取り直している間の Enter は、届いた一覧の 1 件目で確定する(待っている要求はすぐ送る)', async () => {
    const load = vi.fn((query: string) => Promise.resolve(OPTIONS.filter((option) => option.label.includes(query))));
    const { controller, onCommit } = setup({ load });
    await vi.advanceTimersByTimeAsync(0);
    controller.input('センター', false);
    controller.keyDown(key('Enter'), undefined);
    expect(onCommit).not.toHaveBeenCalled();
    expect(load).toHaveBeenLastCalledWith('センター', expect.anything());
    await vi.advanceTimersByTimeAsync(0);
    expect(onCommit).toHaveBeenCalledWith('center', 'down', OPTIONS[2]);
  });

  // 追加(1.7.0 / 実アプリの点検 S2-01・S3-01): 確定を待つ間に打った文字は控えて、確定に添える(動いた先のセルの打ち始め)。
  it('取得中の Enter で確定を待つ間に打った文字は控えて確定に添え、Enter / ↓ は重ねない', async () => {
    const answer = deferred();
    const load = vi.fn((query: string) => (query === '' ? Promise.resolve(OPTIONS) : answer.promise));
    const { controller, onCommit } = setup({ load });
    await vi.advanceTimersByTimeAsync(0);
    controller.input('大阪', false);
    controller.keyDown(key('Enter'), undefined);
    expect(load).toHaveBeenLastCalledWith('大阪', expect.anything());
    const typed = key('x');
    expect(controller.keyDown(typed, undefined)).toBe(true);
    expect(typed.preventDefault).toHaveBeenCalled();
    controller.keyDown(key('y'), undefined);
    controller.keyDown(key('Backspace'), undefined);
    controller.keyDown(key('z'), undefined);
    expect(controller.keyDown(key('Enter'), undefined)).toBe(true);
    expect(controller.keyDown(key('ArrowDown'), undefined)).toBe(true);
    // 修飾キー付き(Ctrl+C など)は控えない。
    expect(controller.keyDown({ ...key('c'), ctrlKey: true }, undefined)).toBe(false);
    expect(controller.getSnapshot().text).toBe('大阪');
    answer.resolve([OPTIONS[1]!]);
    await vi.advanceTimersByTimeAsync(0);
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith('osaka', 'down', OPTIONS[1], 'xz');
  });

  it('控えた文字が無い Backspace は入力欄の文字を消す(打ち直しなので確定の待ちをやめる)', async () => {
    const load = vi.fn((query: string) => (query === '' ? Promise.resolve(OPTIONS) : new Promise<readonly GridSelectEditorOption[]>(() => {})));
    const { controller, onCommit } = setup({ load });
    await vi.advanceTimersByTimeAsync(0);
    controller.input('大阪', false);
    controller.keyDown(key('Enter'), undefined);
    expect(controller.keyDown(key('Backspace'), undefined)).toBe(false);
    controller.input('大', false);
    // 待ちをやめたので、続けて打った文字は入力欄へ入る(控えない)。
    expect(controller.keyDown(key('x'), undefined)).toBe(false);
    expect(onCommit).not.toHaveBeenCalled();
  });

  // 追加(1.7.0 / 実アプリの点検 S2-02): 取り直している間は前の一覧へハイライトを付けない。
  it('取り直している間は ↓ とポインタでハイライトを動かさない', async () => {
    const load = vi.fn((query: string) => (query === '' ? Promise.resolve(OPTIONS) : new Promise<readonly GridSelectEditorOption[]>(() => {})));
    const { controller } = setup({ load });
    await vi.advanceTimersByTimeAsync(0);
    controller.input('商', false);
    expect(controller.getSnapshot().status).toBe('loading');
    controller.keyDown(key('ArrowDown'), undefined);
    controller.hover(1);
    expect(controller.getSnapshot().highlight).toBe(-1);
  });

  // 追加(1.7.0 / 実アプリの点検 S4-05・S2-06・S5-06): 打った後に失敗したら、Enter で同じ文字を取り直す。
  it('候補だけの列で打った後に失敗したら、Enter で取り直す(確定しない)', async () => {
    let fail = true;
    const load = vi.fn((query: string) =>
      fail ? Promise.reject(new Error('timeout')) : Promise.resolve(OPTIONS.filter((option) => option.label.includes(query))),
    );
    const { controller, onCommit, labels } = setup({ load });
    await vi.advanceTimersByTimeAsync(0);
    controller.input('東京', false);
    await vi.advanceTimersByTimeAsync(SELECT_SEARCH_DEBOUNCE_MS);
    expect(controller.getSnapshot().status).toBe('error');
    fail = false;
    expect(controller.keyDown(key('Enter'), undefined)).toBe(true);
    expect(load).toHaveBeenLastCalledWith('東京', expect.anything());
    await vi.advanceTimersByTimeAsync(0);
    expect(controller.getSnapshot().status).toBe('ready');
    expect(labels()).toEqual(['東京商事']);
    expect(onCommit).not.toHaveBeenCalled();
    controller.keyDown(key('Enter'), undefined);
    expect(onCommit).toHaveBeenCalledWith('tokyo', 'down', OPTIONS[0]);
  });

  it('外したら要求を中断し、付け直したら取り直す(React の StrictMode)', async () => {
    const signals: AbortSignal[] = [];
    const load = vi.fn((_query: string, signal: AbortSignal) => {
      signals.push(signal);
      return new Promise<readonly GridSelectEditorOption[]>(() => {});
    });
    const { controller, detach } = setup({ load });
    detach();
    expect(signals[0]?.aborted).toBe(true);
    controller.attach();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('setHandlers で取得の関数を描いたときのものへ差し替える', async () => {
    const first = vi.fn(() => Promise.resolve(OPTIONS));
    const second = vi.fn(() => Promise.resolve([OPTIONS[0]!]));
    const { controller, onCommit, onCancel } = setup({ load: first });
    controller.setHandlers({ onCommit, onCancel, load: second });
    controller.input('東', false);
    await vi.advanceTimersByTimeAsync(SELECT_SEARCH_DEBOUNCE_MS);
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
  });
});