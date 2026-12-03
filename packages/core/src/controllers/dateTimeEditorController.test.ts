// 追加(1.11.0 / 時刻・日時・カレンダーの日付のエディタ): エディタの状態とキー(Enter / Tab / Escape / ↑↓ / Ctrl+Enter)・カレンダーの
//   日と表示・時刻の一覧・日時の時刻の入力欄・フォーカスが外れたときを固定します。
import { describe, expect, it, vi } from 'vitest';
import { createDateTimeEditorController, type DateTimeEditorInit } from './dateTimeEditorController';
import { resolveTimePartRange } from '../logic/dateTimeEditor';

const NOW = new Date(2026, 11, 2, 10, 7);

const key = (name: string, extra: Partial<{ shiftKey: boolean; ctrlKey: boolean; altKey: boolean; metaKey: boolean }> = {}) => ({
  key: name,
  altKey: false,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  preventDefault: vi.fn(),
  ...extra,
});

const setup = (init: Partial<DateTimeEditorInit> & Pick<DateTimeEditorInit, 'kind'>) => {
  const onCommit = vi.fn<DateTimeEditorInit['onCommit']>(() => ({ status: 'committed' as const }));
  const onCancel = vi.fn();
  const controller = createDateTimeEditorController({
    value: null,
    invalidMessage: '読めません',
    now: () => NOW,
    onCommit,
    onCancel,
    ...init,
  });
  return { controller, onCommit, onCancel, snapshot: () => controller.getSnapshot() };
};

describe('date(カレンダー)', () => {
  it('開いたときは値の文字とその月のカレンダー。値が無ければ今日の月', () => {
    const { snapshot } = setup({ kind: 'date', value: '2026/3/15' });
    expect(snapshot()).toMatchObject({ text: '2026-03-15', selectedDate: '2026-03-15', calendarYear: 2026, calendarMonth: 2 });
    const empty = setup({ kind: 'date' }).snapshot();
    expect(empty).toMatchObject({ text: '', selectedDate: null, calendarYear: 2026, calendarMonth: 11 });
  });

  it('打つとカレンダーがその月へ、Enter で読めた日付を確定する', () => {
    const { controller, onCommit, snapshot } = setup({ kind: 'date', value: '2026-12-05' });
    controller.input('1/9', false);
    expect(snapshot()).toMatchObject({ selectedDate: '2026-01-09', calendarMonth: 0 });
    controller.keyDown(key('Enter'), undefined);
    expect(onCommit).toHaveBeenLastCalledWith('2026-01-09', 'down');
  });

  it('打っていない Enter は今の値のまま、読めない文字は知らせて編集を続ける、打ち直すと知らせは消える', () => {
    const { controller, onCommit, snapshot } = setup({ kind: 'date', value: 'あとで' });
    controller.keyDown(key('Enter'), 'right');
    expect(onCommit).toHaveBeenLastCalledWith('あとで', 'right');
    controller.input('来週', false);
    controller.keyDown(key('Tab', { shiftKey: true }), undefined);
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(snapshot().notice).toBe('読めません');
    controller.input('12/24', false);
    expect(snapshot().notice).toBeNull();
    controller.keyDown(key('Tab', { shiftKey: true }), undefined);
    expect(onCommit).toHaveBeenLastCalledWith('2026-12-24', 'left');
  });

  it('↑ は翌日・↓ は前日、空なら今日。PageUp / PageDown は止めるだけ', () => {
    const { controller, snapshot } = setup({ kind: 'date' });
    controller.keyDown(key('ArrowUp'), undefined);
    expect(snapshot().text).toBe('2026-12-02');
    controller.keyDown(key('ArrowUp'), undefined);
    expect(snapshot().text).toBe('2026-12-03');
    controller.keyDown(key('ArrowDown'), undefined);
    controller.keyDown(key('ArrowDown'), undefined);
    expect(snapshot().text).toBe('2026-12-01');
    const page = key('PageDown');
    expect(controller.keyDown(page, undefined)).toBe(true);
    expect(page.preventDefault).toHaveBeenCalled();
    expect(snapshot().text).toBe('2026-12-01');
  });

  it('日を押すと確定、「今日」「クリア」、表示の切り替え', () => {
    const { controller, onCommit, snapshot } = setup({ kind: 'date', value: '2026-12-05' });
    controller.navigate(1);
    expect(snapshot()).toMatchObject({ calendarYear: 2027, calendarMonth: 0 });
    controller.drillUp();
    expect(snapshot().calendarView).toBe('months');
    controller.navigate(-1);
    expect(snapshot().calendarYear).toBe(2026);
    controller.drillUp();
    expect(snapshot().calendarView).toBe('years');
    controller.chooseYear(2030);
    expect(snapshot()).toMatchObject({ calendarYear: 2030, calendarView: 'months' });
    controller.chooseMonth(4);
    expect(snapshot()).toMatchObject({ calendarMonth: 4, calendarView: 'days' });
    controller.chooseDay('2030-05-20');
    expect(onCommit).toHaveBeenLastCalledWith('2030-05-20');
    controller.chooseToday();
    expect(onCommit).toHaveBeenLastCalledWith('2026-12-02');
    controller.clear();
    expect(onCommit).toHaveBeenLastCalledWith('');
  });

  it('検査で拒まれたら知らせ(rejected の文言)', () => {
    const { controller, onCommit, snapshot } = setup({ kind: 'date' });
    onCommit.mockReturnValue({ status: 'rejected', message: '過去の日付は入れられません' });
    controller.input('2020/1/1', false);
    controller.keyDown(key('Enter'), undefined);
    expect(snapshot().notice).toBe('過去の日付は入れられません');
  });
});

describe('time', () => {
  it('打った文字(930)を確定、↑↓ は step の刻み、空なら今の時刻を刻みへ', () => {
    const { controller, onCommit, snapshot } = setup({ kind: 'time', step: 30 });
    controller.keyDown(key('ArrowDown'), undefined);
    expect(snapshot().text).toBe('10:00');
    controller.keyDown(key('ArrowUp'), undefined);
    expect(snapshot().text).toBe('10:30');
    controller.input('907', false);
    controller.keyDown(key('ArrowUp'), undefined);
    expect(snapshot().text).toBe('09:30');
    controller.input('930', false);
    controller.keyDown(key('Enter'), 'none');
    expect(onCommit).toHaveBeenLastCalledWith('09:30', undefined);
  });

  it('時刻の一覧: 刻みの時刻、見せる所とハイライト、押すと確定', () => {
    const { controller, onCommit, snapshot } = setup({ kind: 'time', value: '09:30' });
    expect(controller.timeList).toHaveLength(96);
    expect(snapshot()).toMatchObject({ listAnchor: 38, listHighlight: 38 });
    controller.input('9:40', false);
    expect(snapshot()).toMatchObject({ listAnchor: 38, listHighlight: -1 });
    const empty = setup({ kind: 'time' });
    expect(empty.snapshot()).toMatchObject({ listAnchor: 40, listHighlight: -1 });
    controller.chooseTime(40);
    expect(onCommit).toHaveBeenLastCalledWith('10:00');
  });

  it('時刻の一覧を出す列の ↑↓ は一覧の向き(↓ = 一覧の下 = 後)', () => {
    const { controller, snapshot } = setup({ kind: 'time', value: '09:30', list: true });
    controller.keyDown(key('ArrowDown'), undefined);
    expect(snapshot()).toMatchObject({ text: '09:45', listHighlight: 39 });
    controller.keyDown(key('ArrowUp'), undefined);
    controller.keyDown(key('ArrowUp'), undefined);
    expect(snapshot()).toMatchObject({ text: '09:15', listHighlight: 37 });
  });
});

describe('datetime', () => {
  it('開いたときは「YYYY-MM-DD HH:mm」、時刻だけ打つと日付はセルのまま、日付だけなら defaultTime', () => {
    const { controller, onCommit, snapshot } = setup({ kind: 'datetime', value: '2026-11-20T08:00', defaultTime: '09:00' });
    expect(snapshot()).toMatchObject({ text: '2026-11-20 08:00', selectedDate: '2026-11-20', selectedTime: '08:00' });
    controller.input('13:15', false);
    controller.keyDown(key('Enter'), undefined);
    expect(onCommit).toHaveBeenLastCalledWith('2026-11-20T13:15', 'down');
    controller.input('12/5', false);
    controller.keyDown(key('Enter'), undefined);
    expect(onCommit).toHaveBeenLastCalledWith('2026-12-05T09:00', 'down');
  });

  it('日を押すと日付だけ入れて編集を続ける(時刻は今のまま)', () => {
    const { controller, onCommit, snapshot } = setup({ kind: 'datetime', value: '2026-11-20T08:00' });
    controller.chooseDay('2026-11-25');
    expect(onCommit).not.toHaveBeenCalled();
    expect(snapshot()).toMatchObject({ text: '2026-11-25 08:00', selectedDate: '2026-11-25' });
    const empty = setup({ kind: 'datetime', defaultTime: '09:30' });
    empty.controller.chooseToday();
    expect(empty.snapshot().text).toBe('2026-12-02 09:30');
  });

  it('入力欄の ↑↓ は日付、時刻の入力欄(timeInput)は時刻を step ずつ。時刻の入力欄に打つと入力欄の時刻も変わる', () => {
    const { controller, onCommit, snapshot } = setup({ kind: 'datetime', value: '2026-11-20T08:00', step: 30 });
    controller.keyDown(key('ArrowUp'), undefined);
    expect(snapshot().text).toBe('2026-11-21 08:00');
    controller.keyDownTime(key('ArrowUp'), undefined);
    expect(snapshot()).toMatchObject({ text: '2026-11-21 08:30', timeText: '08:30' });
    controller.inputTime('1745', false);
    expect(snapshot()).toMatchObject({ text: '2026-11-21 17:45', timeText: '1745' });
    controller.inputTime('17', true);
    expect(snapshot().text).toBe('2026-11-21 17:45');
    controller.keyDownTime(key('Enter'), undefined);
    expect(onCommit).toHaveBeenLastCalledWith('2026-11-21T17:45', 'down');
  });

  it('時刻の入力欄の ↑↓ が 0 時をまたぐと日付も動く(1.11.0 / レビュー EA-5)', () => {
    const { controller, snapshot } = setup({ kind: 'datetime', value: '2026-11-20T23:45', step: 15 });
    controller.keyDownTime(key('ArrowUp'), undefined);
    expect(snapshot().text).toBe('2026-11-21 00:00');
    controller.keyDownTime(key('ArrowDown'), undefined);
    expect(snapshot().text).toBe('2026-11-20 23:45');
  });

  it('時刻の入力欄に読めない時刻が残っていれば確定せずに知らせる(1.11.0 / レビュー EA-2)', () => {
    const { controller, onCommit, snapshot } = setup({ kind: 'datetime', value: '2026-11-20T08:00' });
    controller.inputTime('25:00', false);
    expect(snapshot().text).toBe('2026-11-20 08:00');
    controller.keyDown(key('Enter'), undefined);
    expect(onCommit).not.toHaveBeenCalled();
    expect(snapshot().notice).not.toBeNull();
    // 空の時刻の入力欄は入力欄の時刻のまま確定する。
    controller.inputTime('', false);
    controller.keyDown(key('Enter'), undefined);
    expect(onCommit).toHaveBeenLastCalledWith('2026-11-20T08:00', 'down');
  });

  it('時刻の入力欄の読めない時刻は時刻の知らせ。日を選ぶと時刻の部分を選ぶ合図を増やす(1.11.0 の点検 ED1-03 / ED1-04)', () => {
    const { controller, snapshot } = setup({
      kind: 'datetime',
      value: '2026-11-20T08:00',
      invalidTimeMessage: '時刻で入力してください',
    });
    expect(snapshot().timeSelection).toBe(0);
    controller.chooseDay('2026-11-24');
    expect(snapshot()).toMatchObject({ text: '2026-11-24 08:00', timeSelection: 1 });
    controller.chooseDay('2026-11-25');
    expect(snapshot().timeSelection).toBe(2);
    controller.inputTime('99:99', false);
    controller.keyDownTime(key('Enter'), undefined);
    expect(snapshot().notice).toBe('時刻で入力してください');
    // 入力欄の日時が読めないときは日時の知らせ。
    controller.inputTime('', false);
    controller.input('xyz', false);
    controller.keyDown(key('Enter'), undefined);
    expect(snapshot().notice).toBe('読めません');
    expect(resolveTimePartRange('2026-11-24 08:00')).toEqual([11, 16]);
    expect(resolveTimePartRange('2026-11-24')).toBeNull();
  });

  it('Ctrl / ⌘ + Enter は一括入力、無ければ Enter と同じ', () => {
    const onCommitToSelection = vi.fn(() => ({ status: 'committed' as const }));
    const { controller, onCommit } = setup({ kind: 'datetime', onCommitToSelection });
    controller.input('2026/12/5 9:00', false);
    controller.keyDown(key('Enter', { ctrlKey: true }), undefined);
    expect(onCommitToSelection).toHaveBeenLastCalledWith('2026-12-05T09:00');
    expect(onCommit).not.toHaveBeenCalled();
    const plain = setup({ kind: 'datetime' });
    plain.controller.input('2026/12/5 9:00', false);
    plain.controller.keyDown(key('Enter', { metaKey: true }), undefined);
    expect(plain.onCommit).toHaveBeenLastCalledWith('2026-12-05T09:00', 'down');
  });
});

describe('フォーカスが外れたとき・打ちかけ', () => {
  it('読める文字は確定、読めない文字と検査で拒まれたら取り消し、打っていなければ取り消し', () => {
    const readable = setup({ kind: 'time' });
    readable.controller.input('9', false);
    readable.controller.blur();
    expect(readable.onCommit).toHaveBeenLastCalledWith('09:00');
    const unreadable = setup({ kind: 'time' });
    unreadable.controller.input('あとで', false);
    unreadable.controller.blur();
    expect(unreadable.onCommit).not.toHaveBeenCalled();
    expect(unreadable.onCancel).toHaveBeenCalled();
    const rejected = setup({ kind: 'date' });
    rejected.onCommit.mockReturnValue({ status: 'rejected', message: 'NG' });
    rejected.controller.input('12/5', false);
    rejected.controller.blur();
    expect(rejected.onCancel).toHaveBeenCalled();
    const untouched = setup({ kind: 'date', value: '2026-12-05' });
    untouched.controller.blur();
    expect(untouched.onCommit).not.toHaveBeenCalled();
    expect(untouched.onCancel).toHaveBeenCalled();
  });

  it('打ち始めの文字で開いたときは打ったものとして扱い、空にして確定すると値を消す', () => {
    const { controller, onCommit, snapshot } = setup({ kind: 'date', value: '2026-12-05', initialText: '3' });
    expect(snapshot().text).toBe('3');
    controller.input('', false);
    controller.keyDown(key('Enter'), undefined);
    expect(onCommit).toHaveBeenLastCalledWith('', 'down');
  });

  it('flush は読める打ちかけだけ書く', () => {
    const { controller, onCommit } = setup({ kind: 'time' });
    controller.flush();
    expect(onCommit).not.toHaveBeenCalled();
    controller.input('abc', false);
    controller.flush();
    expect(onCommit).not.toHaveBeenCalled();
    controller.input('1200', false);
    controller.flush();
    expect(onCommit).toHaveBeenLastCalledWith('12:00');
  });
});
