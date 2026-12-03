// 追加(1.11.0 / 時刻・日時・カレンダーの日付のエディタ): 打った文字の読み方・↑ / ↓ の動き・時刻の一覧と、値の読み方(貼り付け)・
//   セルの文字を固定します。
import { describe, expect, it } from 'vitest';
import {
  buildTimeList,
  findTimeListIndex,
  floorTimeToStep,
  formatDateTimeEditorStartText,
  readTypedDate,
  readTypedDateTime,
  readTypedTime,
  resolveDateTimeTypedText,
  resolveDefaultTime,
  resolveTimeListAnchor,
  resolveTimeStep,
  shiftDateKey,
  shiftTimeStep,
  shiftTimeValue,
} from './dateTimeEditor';
import {
  formatDateTimeText,
  parseDateTimeEditorValue,
  parseTimeEditorValue,
  toDateTimeValue,
  toTimeValue,
} from './dateTimeValues';
import { formatCellText, formatEditorValueText } from './cellText';
import { getInvalidMessage } from './validation';
import { resolveCellParser, toEditorStartText } from './editorValues';
import { inferColumnFilterType } from './inferFilterType';
import { createSourceOrder, filterOrderByGlobalText, toGlobalFilterColumns } from './filtering';
import type { GridColumn } from '../model/gridTypes.unbound';

const TODAY = new Date(2026, 11, 2, 10, 7);

describe('値の読み方(貼り付け・既定のパーサ)', () => {
  it('時刻: H:mm / HH:mm / 秒が 0 / AM・PM / 時分 / 全角は読み、数字だけ・0 でない秒・範囲の外は読まない', () => {
    expect(toTimeValue('9:30')).toBe('09:30');
    expect(toTimeValue('09:30:00')).toBe('09:30');
    expect(toTimeValue('9:30 PM')).toBe('21:30');
    expect(toTimeValue('12:00 am')).toBe('00:00');
    expect(toTimeValue('9時30分')).toBe('09:30');
    expect(toTimeValue('９：３０')).toBe('09:30');
    expect(toTimeValue('930')).toBe('');
    expect(toTimeValue('9:30:15')).toBe('');
    expect(toTimeValue('24:00')).toBe('');
    expect(toTimeValue(new Date(2026, 0, 1, 7, 5))).toBe('07:05');
    expect(toTimeValue(42)).toBe('');
  });

  it('日時: 日付と時刻を T か空白で、日付だけは defaultTime、タイムゾーン付きは読まない', () => {
    expect(toDateTimeValue('2026-12-05T09:30')).toBe('2026-12-05T09:30');
    expect(toDateTimeValue('2026/12/5 9:30')).toBe('2026-12-05T09:30');
    expect(toDateTimeValue('2026-12-05')).toBe('2026-12-05T00:00');
    expect(toDateTimeValue('2026-12-05', '09:00')).toBe('2026-12-05T09:00');
    // 月 / 日 / 年(米国の Excel の形。1.11.0 の点検 ED1-01)。
    expect(toDateTimeValue('12/5/2026 9:30')).toBe('2026-12-05T09:30');
    expect(toDateTimeValue('4/11/2026 9:30 PM')).toBe('2026-04-11T21:30');
    expect(toDateTimeValue('12/5/2026', '09:00')).toBe('2026-12-05T09:00');
    expect(toDateTimeValue('2/30/2026 9:30')).toBe('');
    expect(toDateTimeValue('2026-12-05T09:30Z')).toBe('');
    expect(toDateTimeValue('2026-02-30 09:30')).toBe('');
    expect(toDateTimeValue('12/5 9:30')).toBe('');
    expect(toDateTimeValue(new Date(2026, 11, 5, 9, 30))).toBe('2026-12-05T09:30');
  });

  it('既定のパーサ: 空は null、読めればそろえた形、読めなければ生の文字のまま', () => {
    expect(parseTimeEditorValue('  ')).toBeNull();
    expect(parseTimeEditorValue('9:30')).toBe('09:30');
    expect(parseTimeEditorValue('abc')).toBe('abc');
    expect(parseDateTimeEditorValue('')).toBeNull();
    expect(parseDateTimeEditorValue('2026/12/5', '08:30')).toBe('2026-12-05T08:30');
    expect(parseDateTimeEditorValue('next week')).toBe('next week');
  });

  it('列のパーサ・開いたときの文字・strict の検査・フィルターの推定', () => {
    const time: GridColumn<unknown> = { key: 't', width: 80, editor: { type: 'time', strict: true } };
    const datetime: GridColumn<unknown> = { key: 'd', width: 80, editor: { type: 'datetime', defaultTime: '09:00', strict: true } };
    expect(resolveCellParser(time)('9:30', {})).toBe('09:30');
    expect(resolveCellParser(datetime)('2026/12/5', {})).toBe('2026-12-05T09:00');
    expect(toEditorStartText(time, '9:30')).toBe('09:30');
    expect(toEditorStartText(datetime, '2026-12-05 09:30')).toBe('2026-12-05T09:30');
    expect(getInvalidMessage(time, {}, 'abc')).toBe('時刻で入力してください(例: 9:30)');
    expect(getInvalidMessage(time, {}, '09:30')).toBeNull();
    expect(getInvalidMessage(time, {}, null)).toBeNull();
    expect(getInvalidMessage(datetime, {}, 'abc')).toBe('日時で入力してください(例: 2026/3/15 9:30)');
    expect(getInvalidMessage(datetime, {}, '2026-12-05T09:30')).toBeNull();
    const infer = (editorType: string) =>
      inferColumnFilterType({ editorType, rowCount: 2, getRawValueAt: (index) => ['09:30', '10:00'][index] }).filterType;
    expect(infer('datetime')).toBe('dateSet');
    expect(infer('time')).toBe('textSet');
  });

  it('セルの文字: datetime は「YYYY-MM-DD HH:mm」、読めない値と valueFormatter はそのまま', () => {
    expect(formatDateTimeText('2026-12-05T09:30')).toBe('2026-12-05 09:30');
    expect(formatDateTimeText('abc')).toBeUndefined();
    expect(formatEditorValueText({ type: 'datetime' }, '2026-12-05T09:30')).toBe('2026-12-05 09:30');
    expect(formatEditorValueText({ type: 'datetime' }, 'abc')).toBe('abc');
    // 日付だけの値は列の defaultTime で出す(1.11.0 / レビュー EA-10)。
    expect(formatEditorValueText({ type: 'datetime' }, '2026-12-05')).toBe('2026-12-05 00:00');
    expect(formatEditorValueText({ type: 'datetime', defaultTime: '09:00' }, '2026-12-05')).toBe('2026-12-05 09:00');
    expect(formatEditorValueText({ type: 'datetime', defaultTime: '09:00' }, '2026-12-05T08:00')).toBe('2026-12-05 08:00');
    expect(formatEditorValueText({ type: 'time' }, '09:30')).toBe('09:30');
    expect(formatEditorValueText(undefined, null)).toBe('');
    const column: GridColumn<unknown> = {
      key: 'd',
      width: 80,
      editor: { type: 'datetime' },
      valueFormatter: ({ value }) => `[${String(value)}]`,
    };
    expect(formatCellText(column, '2026-12-05T09:30', {})).toBe('[2026-12-05T09:30]');
  });
});

describe('打った文字の読み方(エディタ)', () => {
  it('時刻: 930 / 0930 / 9 / 9:30 / 9:5 / 9.30 / 9時30分 / 午後3時 / 9pm / 全角', () => {
    expect(readTypedTime('930')).toBe('09:30');
    expect(readTypedTime('0930')).toBe('09:30');
    expect(readTypedTime('1745')).toBe('17:45');
    expect(readTypedTime('9')).toBe('09:00');
    expect(readTypedTime('9:30')).toBe('09:30');
    expect(readTypedTime('9:5')).toBe('09:05');
    expect(readTypedTime('9.30')).toBe('09:30');
    expect(readTypedTime('9:')).toBe('09:00');
    expect(readTypedTime('9時30分')).toBe('09:30');
    expect(readTypedTime('9時')).toBe('09:00');
    expect(readTypedTime('午後3時')).toBe('15:00');
    expect(readTypedTime('午前12時')).toBe('00:00');
    expect(readTypedTime('午後12時')).toBe('12:00');
    expect(readTypedTime('9pm')).toBe('21:00');
    expect(readTypedTime('９３０')).toBe('09:30');
    expect(readTypedTime('  ')).toBe('');
    expect(readTypedTime('2460')).toBeNull();
    expect(readTypedTime('午後13時')).toBeNull();
    expect(readTypedTime('abc')).toBeNull();
    expect(readTypedTime('12345')).toBeNull();
  });

  it('日付: 2026/12/5 / 12/5(今年)/ 1205 / 20261205 / 年月日 / 月日 / 全角 / ほかの書き方', () => {
    expect(readTypedDate('2026/12/5', TODAY)).toBe('2026-12-05');
    expect(readTypedDate('2027-1-9', TODAY)).toBe('2027-01-09');
    expect(readTypedDate('12/5', TODAY)).toBe('2026-12-05');
    expect(readTypedDate('1205', TODAY)).toBe('2026-12-05');
    expect(readTypedDate('125', TODAY)).toBe('2026-01-25');
    expect(readTypedDate('20261205', TODAY)).toBe('2026-12-05');
    expect(readTypedDate('2026年12月5日', TODAY)).toBe('2026-12-05');
    expect(readTypedDate('12月5日', TODAY)).toBe('2026-12-05');
    expect(readTypedDate('１２／５', TODAY)).toBe('2026-12-05');
    expect(readTypedDate('Nov 1 2026', TODAY)).toBe('2026-11-01');
    expect(readTypedDate('', TODAY)).toBe('');
    expect(readTypedDate('2/30', TODAY)).toBeNull();
    expect(readTypedDate('2026', TODAY)).toBeNull();
    expect(readTypedDate('abc', TODAY)).toBeNull();
  });

  it('日時: 日付と時刻・日付だけ(defaultTime)・時刻だけ(今のセルの日付、無ければ今日)', () => {
    const context = { currentDate: '2026-11-20', defaultTime: '09:00', today: TODAY };
    expect(readTypedDateTime('2026/12/5 9:30', context)).toBe('2026-12-05T09:30');
    expect(readTypedDateTime('12/5 930', context)).toBe('2026-12-05T09:30');
    expect(readTypedDateTime('2026-12-05T09:30', context)).toBe('2026-12-05T09:30');
    expect(readTypedDateTime('2026年12月5日 9時30分', context)).toBe('2026-12-05T09:30');
    expect(readTypedDateTime('12月5日9時', context)).toBe('2026-12-05T09:00');
    expect(readTypedDateTime('12/5', context)).toBe('2026-12-05T09:00');
    expect(readTypedDateTime('1205', context)).toBe('2026-12-05T09:00');
    expect(readTypedDateTime('9:30', context)).toBe('2026-11-20T09:30');
    expect(readTypedDateTime('15時', { ...context, currentDate: null })).toBe('2026-12-02T15:00');
    expect(readTypedDateTime('', context)).toBe('');
    expect(readTypedDateTime('12/5 25:00', context)).toBeNull();
    expect(readTypedDateTime('abc', context)).toBeNull();
    // 日付に空白の入る書き方は後ろの空白から分ける。時刻が読めなければ読めない文字(1.11.0 / レビュー EA-4)。
    expect(readTypedDateTime('2026年 12月 5日 9:30', context)).toBe('2026-12-05T09:30');
    // 「9時半」は 9:30(レビュー EB の要望)。
    expect(readTypedDateTime('12/5 9時半', context)).toBe('2026-12-05T09:30');
    expect(readTypedDateTime('午後3時半', context)).toBe('2026-11-20T15:30');
    expect(readTypedDateTime('2026年 12月 5日 25:00', context)).toBeNull();
  });

  it('開いたときの文字と、打ち始めの文字の見分け', () => {
    expect(formatDateTimeEditorStartText('datetime', '2026-12-05T09:30', '00:00')).toBe('2026-12-05 09:30');
    expect(formatDateTimeEditorStartText('datetime', '2026-12-05', '08:00')).toBe('2026-12-05 08:00');
    expect(formatDateTimeEditorStartText('datetime', 'abc', '00:00')).toBe('abc');
    expect(formatDateTimeEditorStartText('time', '9:30', '00:00')).toBe('09:30');
    expect(formatDateTimeEditorStartText('date', '2026/12/5', '00:00')).toBe('2026-12-05');
    expect(formatDateTimeEditorStartText('date', null, '00:00')).toBe('');
    // グリッドの初期値がそろえた形か値の文字なら、値から開いた。
    expect(resolveDateTimeTypedText('datetime', '2026-12-05T09:30', new Date(2026, 11, 5, 9, 30), '00:00')).toBeUndefined();
    expect(resolveDateTimeTypedText('date', '2026-12-05', '2026/12/5', '00:00')).toBeUndefined();
    expect(resolveDateTimeTypedText('time', '', null, '00:00')).toBeUndefined();
    expect(resolveDateTimeTypedText('time', '9', null, '00:00')).toBe('9');
    expect(resolveDateTimeTypedText('date', '1', '2026-12-05', '00:00')).toBe('1');
  });
});

describe('↑ / ↓ と時刻の一覧', () => {
  it('step を 1〜720 の整数へ、defaultTime を HH:mm へ', () => {
    expect(resolveTimeStep(undefined)).toBe(15);
    expect(resolveTimeStep(30)).toBe(30);
    expect(resolveTimeStep(0)).toBe(1);
    expect(resolveTimeStep(10_000)).toBe(720);
    expect(resolveTimeStep(7.6)).toBe(8);
    expect(resolveTimeStep(Number.NaN)).toBe(15);
    expect(resolveDefaultTime('9:00')).toBe('09:00');
    expect(resolveDefaultTime('abc')).toBe('00:00');
  });

  it('日付は 1 日ずつ(月と年をまたぐ)', () => {
    expect(shiftDateKey('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftDateKey('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('時刻は刻みの上で動き、刻みに無い時刻はそろえてから、日をまたぐと回る', () => {
    expect(shiftTimeValue('09:00', 1, 15)).toBe('09:15');
    expect(shiftTimeValue('09:07', 1, 15)).toBe('09:15');
    expect(shiftTimeValue('09:07', -1, 15)).toBe('09:00');
    expect(shiftTimeValue('09:15', -1, 15)).toBe('09:00');
    expect(shiftTimeValue('23:45', 1, 15)).toBe('00:00');
    expect(shiftTimeValue('00:00', -1, 30)).toBe('23:30');
    // 1440 を割り切らない刻みは、回るときに一覧の端へ(1.11.0 / レビュー EA-8)。
    expect(shiftTimeValue('23:45', 1, 25)).toBe('00:00');
    expect(shiftTimeValue('00:00', -1, 25)).toBe('23:45');
    expect(shiftTimeStep('23:50', 1, 15)).toEqual({ time: '00:00', dayShift: 1 });
    expect(shiftTimeStep('00:10', -1, 15)).toEqual({ time: '00:00', dayShift: 0 });
    expect(shiftTimeStep('00:00', -1, 15)).toEqual({ time: '23:45', dayShift: -1 });
    expect(floorTimeToStep(TODAY, 15)).toBe('10:00');
  });

  it('一覧は 00:00 から step 分ごと、位置は刻みの上だけ', () => {
    expect(buildTimeList(15)).toHaveLength(96);
    expect(buildTimeList(15).slice(0, 3)).toEqual(['00:00', '00:15', '00:30']);
    expect(buildTimeList(7).at(-1)).toBe('23:55');
    expect(findTimeListIndex('09:30', 15)).toBe(38);
    expect(findTimeListIndex('09:31', 15)).toBe(-1);
    expect(findTimeListIndex(null, 15)).toBe(-1);
    expect(resolveTimeListAnchor('09:31', 15)).toBe(38);
  });
});

// 追加(1.11.0 / レビュー EB-5): グローバルフィルターは datetime の列の値と画面の文字のどちらでも当たる。
describe('グローバルフィルター(datetime)', () => {
  it('値(T)と画面の文字(空白)のどちらでも当たり、valueFormatter のある列は今までどおり', () => {
    type Plan = { at: unknown };
    const rows: Plan[] = [{ at: '2026-12-02T09:30' }, { at: '2026-12-03T10:00' }, { at: null }];
    const order = createSourceOrder(rows.length);
    const columns = toGlobalFilterColumns<Plan>([{ key: 'at', width: 120, editor: { type: 'datetime' } }], undefined);
    expect(Array.from(filterOrderByGlobalText(rows, order, columns, '2026-12-02 09:30'))).toEqual([0]);
    expect(Array.from(filterOrderByGlobalText(rows, order, columns, '2026-12-02T09:30'))).toEqual([0]);
    const formatted: GridColumn<Plan>[] = [
      { key: 'at', width: 120, editor: { type: 'datetime' }, valueFormatter: ({ value }) => `[${String(value)}]` },
    ];
    expect(toGlobalFilterColumns(formatted, undefined)).toBe(formatted);
  });
});
