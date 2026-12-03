// 追加(1.11.0 / 時刻・日時・カレンダーの日付のエディタ): エディタに打った文字の読み方と、↑ / ↓ の動き・時刻の一覧の純粋ロジックです
//   (React 版と Solid 版の DateTimeCellEditor と core controllers/dateTimeEditorController が使う)。
//   - 打った文字は貼り付け(logic/dateTimeValues)より広く読みます: 時刻は「930」「0930」「9」「9:30」「9時30分」「午後3時」、日付は
//     「2026/12/5」「12/5」「1205」「20261205」「2026年12月5日」「12月5日」(年が無ければ今年)。全角の数字も。
//   - 日時は日付と時刻を空白か T でつなぎます。日付だけなら時刻は defaultTime、時刻だけ(「:」「時」「AM / PM」「午前 / 午後」の
//     付いた文字)なら日付は今のセルの日付(空なら今日)。数字だけの「1205」は日付(12 月 5 日)として読みます。
//   - 読めた値はそろえた形('YYYY-MM-DD' / 'HH:mm' / 'YYYY-MM-DDTHH:mm')、空(空白だけ)は ''、読めなければ null。
import { formatDateKey } from './filtering';
import { readTypedDateCommitValue } from './editorStart';
import { toDateInputValue } from './editorValues';
import {
  formatDateParts,
  formatDateTimeText,
  formatTimeParts,
  toDateTimeValue,
  toHalfWidthDateTimeText,
  toTimeValue,
} from './dateTimeValues';

export type DateTimeEditorKind = 'date' | 'time' | 'datetime';

// ↑ / ↓ の幅と時刻の一覧の間隔(分)の既定。
export const DEFAULT_TIME_STEP = 15;
const MAX_TIME_STEP = 720;
const MINUTES_PER_DAY = 24 * 60;

// step(分)を 1〜720 の整数へ(数でなければ既定の 15)。
export const resolveTimeStep = (step: unknown): number => {
  if (typeof step !== 'number' || !Number.isFinite(step)) {
    return DEFAULT_TIME_STEP;
  }
  return Math.min(MAX_TIME_STEP, Math.max(1, Math.round(step)));
};

// defaultTime を 'HH:mm' へ(読めなければ '00:00')。
export const resolveDefaultTime = (defaultTime: unknown): string => toTimeValue(defaultTime) || '00:00';

// 「午前 / 午後」を前に付けた時刻(「午後3時」「午前9:30」)。
const MERIDIEM_PREFIX = /^(午前|午後)\s*(.+)$/;
// 「9:5」「9.30」「9:」のように分が 1 桁・区切りが「.」・分が無い時刻。
const LOOSE_TIME = /^(\d{1,2})[:.](\d{1,2})?$/;
// 分の無い「9pm」。
const HOUR_MERIDIEM = /^(\d{1,2})\s*([ap]\.?m\.?)$/i;

const readLooseTime = (text: string): string | null => {
  const strict = toTimeValue(text.replace(HOUR_MERIDIEM, '$1:00 $2'));
  if (strict !== '') {
    return strict;
  }
  const loose = LOOSE_TIME.exec(text);
  if (loose) {
    return formatTimeParts(Number(loose[1]), Number(loose[2] ?? 0));
  }
  // 数字だけ: 1〜2 桁は時(「9」= 9:00)、3〜4 桁は後ろの 2 桁が分(「930」「0930」= 9:30)。
  if (/^\d{1,4}$/.test(text)) {
    return text.length <= 2
      ? formatTimeParts(Number(text), 0)
      : formatTimeParts(Number(text.slice(0, -2)), Number(text.slice(-2)));
  }
  return null;
};

/**
 * 時刻のエディタに打った文字を 'HH:mm' へ。空は ''、読めなければ null。
 */
export const readTypedTime = (raw: string): string | null => {
  // 追加(1.11.0 / レビュー EB の要望): 「9時半」は 9:30。
  const text = toHalfWidthDateTimeText(raw).replace(/時\s*半$/, '時30分');
  if (text === '') {
    return '';
  }
  const meridiem = MERIDIEM_PREFIX.exec(text);
  if (!meridiem) {
    return readLooseTime(text);
  }
  const time = readLooseTime(meridiem[2]!.trim());
  if (time === null) {
    return null;
  }
  // 12 時制なので 0〜12 時だけ(「午後0時」= 12:00、「午後12時」= 12:00、「午前12時」= 0:00)。
  const hours = Number(time.slice(0, 2));
  if (hours > 12) {
    return null;
  }
  return formatTimeParts((hours % 12) + (meridiem[1] === '午後' ? 12 : 0), Number(time.slice(3)));
};

// 年月日の書き方(「年」「月」は「/」へ、終わりの「日」は消す)。
const toDateSeparators = (text: string): string =>
  text
    .replace(/\s*[年月]\s*/g, '/')
    .replace(/\s*日\s*$/, '')
    .trim();

const MONTH_DAY = /^(\d{1,2})[-/.](\d{1,2})$/;
const YEAR_MONTH_DAY = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/;
const COMPACT_YEAR_MONTH_DAY = /^(\d{4})(\d{2})(\d{2})$/;
const COMPACT_MONTH_DAY = /^(\d{1,2})(\d{2})$/;

/**
 * 日付のエディタに打った文字を 'YYYY-MM-DD' へ。空は ''、読めなければ null。年が無ければ today の年。
 */
export const readTypedDate = (raw: string, today: Date): string | null => {
  const text = toDateSeparators(toHalfWidthDateTimeText(raw));
  if (text === '') {
    return '';
  }
  const year = today.getFullYear();
  let match = YEAR_MONTH_DAY.exec(text);
  if (match) {
    return formatDateParts(Number(match[1]), Number(match[2]), Number(match[3]));
  }
  match = MONTH_DAY.exec(text);
  if (match) {
    return formatDateParts(year, Number(match[1]), Number(match[2]));
  }
  match = COMPACT_YEAR_MONTH_DAY.exec(text);
  if (match) {
    return formatDateParts(Number(match[1]), Number(match[2]), Number(match[3]));
  }
  match = COMPACT_MONTH_DAY.exec(text);
  if (match) {
    return formatDateParts(year, Number(match[1]), Number(match[2]));
  }
  // ほかの書き方(「Nov 1 2026」「11/2/26」など)は貼り付けと同じ読み方。
  return readTypedDateCommitValue(raw) || null;
};

// 時刻だけを打ったとみなす印(数字だけの「1205」は日付)。
const TIME_MARK = /[:時]|[ap]\.?m\.?$|^午[前後]/i;

export type TypedDateTimeContext = {
  // 時刻だけを打ったときに使う日付('YYYY-MM-DD'。今のセルの日付。無ければ今日)。
  currentDate: string | null;
  defaultTime: string;
  today: Date;
};

/**
 * 日時のエディタに打った文字を 'YYYY-MM-DDTHH:mm' へ。空は ''、読めなければ null。
 */
export const readTypedDateTime = (raw: string, context: TypedDateTimeContext): string | null => {
  // 「2026年12月5日 9時30分」「12月5日9時」は「日」の後ろで日付と時刻を分けます。
  const text = toHalfWidthDateTimeText(raw).replace(/日\s*(?=\S)/, '日 ');
  if (text === '') {
    return '';
  }
  const split = /^(\S+?)(?:T|\s+)(\S.*)$/.exec(text);
  if (split) {
    const date = readTypedDate(split[1]!, context.today);
    const time = readTypedTime(split[2]!);
    if (date && time) {
      return `${date}T${time}`;
    }
  }
  if (TIME_MARK.test(text)) {
    const time = readTypedTime(text);
    if (time) {
      return `${context.currentDate ?? formatDateKey(context.today)}T${time}`;
    }
    // 変更(1.11.0 の見直し EA-4): 日付に空白の入る書き方(「Dec 5, 2026 9:30 AM」)は、後ろの空白から順に分けて読みます。
    //   時刻の印があるのに分けられなければ読めない文字(日付だけを読んで時刻を黙って落とさない)。
    const spaces = [...text.matchAll(/\s+/g)].reverse();
    for (const space of spaces) {
      const index = space.index ?? 0;
      const date = readTypedDate(text.slice(0, index), context.today);
      const time = readTypedTime(text.slice(index + space[0].length));
      if (date && time) {
        return `${date}T${time}`;
      }
    }
    return null;
  }
  const date = readTypedDate(text, context.today);
  return date ? `${date}T${context.defaultTime}` : null;
};

export type DateTimeEditorReadContext = {
  defaultTime: string;
  today: Date;
  currentDate: string | null;
};

// 種類ごとに打った文字を読みます(空は ''、読めなければ null)。
export const readTypedDateTimeValue = (
  kind: DateTimeEditorKind,
  raw: string,
  context: DateTimeEditorReadContext,
): string | null =>
  kind === 'date'
    ? readTypedDate(raw, context.today)
    : kind === 'time'
      ? readTypedTime(raw)
      : readTypedDateTime(raw, context);

// 値を入力欄の文字へ(セルと同じ形。datetime は T を空白に)。読めない値は値の文字のまま。
export const formatDateTimeEditorText = (kind: DateTimeEditorKind, value: string): string =>
  kind === 'datetime' ? value.replace('T', ' ') : value;

// 追加(1.11.0 の実アプリの点検 ED1-03): 日時のエディタの文字('YYYY-MM-DD HH:mm')の時刻の部分の位置(最後の空白の後ろ)。
//   時刻の部分が無ければ null。
export const resolveTimePartRange = (text: string): [number, number] | null => {
  const space = text.trimEnd().lastIndexOf(' ');
  return space < 0 || space === text.length - 1 ? null : [space + 1, text.length];
};

// セルの値から開いたときの入力欄の文字。
export const formatDateTimeEditorStartText = (
  kind: DateTimeEditorKind,
  value: unknown,
  defaultTime: string,
): string => {
  const text = String(value ?? '');
  if (kind === 'date') {
    return toDateInputValue(value) || text;
  }
  if (kind === 'time') {
    return toTimeValue(value) || text;
  }
  return formatDateTimeText(toDateTimeValue(value, defaultTime)) ?? text;
};

// 印字キー / IME の確定で開いたときの文字(F2 / Enter / ダブルクリックで開いたときは undefined)。グリッドが渡す初期値は、
//   値から開いたときはそろえた形(logic/editorValues の toEditorStartText)か値の文字です。
export const resolveDateTimeTypedText = (
  kind: DateTimeEditorKind,
  initialValue: string,
  value: unknown,
  defaultTime: string,
): string | undefined => {
  const text = String(value ?? '');
  if (initialValue === text) {
    return undefined;
  }
  const normalized =
    kind === 'date' ? toDateInputValue(value) : kind === 'time' ? toTimeValue(value) : toDateTimeValue(value, defaultTime);
  return normalized !== '' && initialValue === normalized ? undefined : initialValue;
};

// 'YYYY-MM-DD' を days 日ずらします。
export const shiftDateKey = (key: string, days: number): string => {
  const [year, month, day] = key.split('-').map(Number) as [number, number, number];
  return formatDateKey(new Date(year, month - 1, day + days));
};

const toMinutes = (time: string): number => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const fromMinutes = (minutes: number): string => {
  const wrapped = ((minutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  return formatTimeParts(Math.floor(wrapped / 60), wrapped % 60) ?? '00:00';
};

// 時刻('HH:mm')を step 分の刻みの上で 1 つ動かします(direction 1 = 後、-1 = 前)。刻みの上に無い時刻は刻みへそろえて
//   から(09:07 の ↑ は 09:15、↓ は 09:00)。日をまたぐと回ります(23:45 の ↑ は 00:00)。dayShift は日をまたいだ向き
//   (日時の時刻の入力欄が日付も動かすため)。
// 変更(1.11.0 の見直し EA-8): 1440 を割り切らない step(25 など)は、回るときに一覧の端(00:00 / 最後の刻み)へ寄せます
//   (今までは 23:45 の ↑ が一覧に無い 00:10 になっていた)。
export const shiftTimeStep = (time: string, direction: 1 | -1, step: number): { time: string; dayShift: -1 | 0 | 1 } => {
  const minutes = toMinutes(time);
  const base =
    direction > 0 ? Math.floor(minutes / step) * step + step : Math.ceil(minutes / step) * step - step;
  if (base >= MINUTES_PER_DAY) {
    return { time: fromMinutes(0), dayShift: 1 };
  }
  if (base < 0) {
    return { time: fromMinutes(Math.floor((MINUTES_PER_DAY - 1) / step) * step), dayShift: -1 };
  }
  return { time: fromMinutes(base), dayShift: 0 };
};
export const shiftTimeValue = (time: string, direction: 1 | -1, step: number): string =>
  shiftTimeStep(time, direction, step).time;

// 今の時刻を step 分の刻みへ切り下げます(空の入力欄の ↑ / ↓ と、時刻の一覧の初めに見せる所)。
export const floorTimeToStep = (now: Date, step: number): string =>
  fromMinutes(Math.floor((now.getHours() * 60 + now.getMinutes()) / step) * step);

// 時刻の一覧(00:00 から step 分ごと)。
export const buildTimeList = (step: number): string[] => {
  const times: string[] = [];
  for (let minutes = 0; minutes < MINUTES_PER_DAY; minutes += step) {
    times.push(fromMinutes(minutes));
  }
  return times;
};

// 一覧の中の時刻の位置(刻みの上に無ければ -1)。
export const findTimeListIndex = (time: string | null, step: number): number => {
  if (time === null) {
    return -1;
  }
  const minutes = toMinutes(time);
  return minutes % step === 0 ? minutes / step : -1;
};

// 一覧で見せる所(時刻を含む刻みの位置)。
export const resolveTimeListAnchor = (time: string, step: number): number => Math.floor(toMinutes(time) / step);

// 時刻の一覧を開いたときの scrollTop(見せる所を一覧の真ん中に)。
export const centerTimeListRow = (index: number, viewportHeight: number, rowHeight: number, count: number): number => {
  const max = Math.max(0, count * rowHeight - viewportHeight);
  return Math.min(max, Math.max(0, Math.round(index * rowHeight - (viewportHeight - rowHeight) / 2)));
};

const POPUP_MARGIN = 8;
const POPUP_OFFSET = 2;

// カレンダーの置き場所(position: fixed の left / top)。セルの下に置き、下に入らなければ上、上にも入らなければ画面の中に収まる
//   ところ。横は画面の中へ(左右に 8px の余白)。
export const placeDateTimePopup = (
  anchor: { left: number; top: number; bottom: number },
  size: { width: number; height: number },
  viewportWidth: number,
  viewportHeight: number,
): { left: number; top: number } => {
  const maxLeft = Math.max(POPUP_MARGIN, viewportWidth - size.width - POPUP_MARGIN);
  const left = Math.min(Math.max(anchor.left, POPUP_MARGIN), maxLeft);
  const below = anchor.bottom + POPUP_OFFSET;
  if (below + size.height <= viewportHeight - POPUP_MARGIN) {
    return { left, top: below };
  }
  const above = anchor.top - POPUP_OFFSET - size.height;
  if (above >= POPUP_MARGIN) {
    return { left, top: above };
  }
  return { left, top: Math.max(POPUP_MARGIN, viewportHeight - POPUP_MARGIN - size.height) };
};

// タッチが主の端末か(値から開いたときはブラウザの入力欄にする)。
export const isCoarsePointer = (): boolean =>
  typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
