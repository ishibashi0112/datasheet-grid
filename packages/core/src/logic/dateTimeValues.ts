// 追加(1.11.0 / 時刻と日時のエディタ): time('HH:mm')と datetime('YYYY-MM-DDTHH:mm'。タイムゾーンなし)の値の読み方と、
//   セルに出す文字です。既定のパーサ(確定・貼り付け・Delete)・strict の検査・セルの表示(datetime は T を空白に)・コピーが使います。
//   エディタの部品(dateTimeEditors の機能)が無い構成でも、貼り付けた値の形は同じにします(本体に置く)。
//   エディタに打った文字の読み方(930・12/5・1205 など、貼り付けより広い)は logic/dateTimeEditor にあります。
//   - 秒は扱いません。秒が 0 の書き方(Excel の「9:30:00」)は読み、0 でない秒は読めない値(黙って切り捨てない)。
//   - 貼り付けでは数字だけの文字(「930」「1205」)を時刻 / 日付として読みません(今の date の貼り付けと同じ。数量やコードを
//     誤って時刻にしないため)。
//   - タイムゾーン付きの文字(「…Z」「…+09:00」)は読めない値です(端末の時刻へ直すと、別の時刻に見えるため)。

const pad2 = (value: number): string => String(value).padStart(2, '0');

// 全角の英数字・記号と全角の空白を半角へ、長音やマイナスの類を「-」へ(IME をオンのまま打った・貼った文字)。
export const toHalfWidthDateTimeText = (raw: string): string =>
  raw
    .replace(/[！-～]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/\u3000/g, ' ')
    .replace(/[ー−‐‑ｰ]/g, '-')
    .trim();

// 時 / 分が範囲の中なら 'HH:mm'。
export const formatTimeParts = (hours: number, minutes: number): string | null =>
  Number.isInteger(hours) && Number.isInteger(minutes) && hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59
    ? `${pad2(hours)}:${pad2(minutes)}`
    : null;

// 'H:mm' / 'HH:mm' / 'H:mm:00'(秒は 0 だけ)/ 後ろに AM / PM。「9時30分」「9時」も。
const TIME_PATTERN = /^(\d{1,2}):(\d{2})(?::(\d{2})(?:\.0+)?)?\s*([ap]\.?m\.?)?$/i;
const JAPANESE_TIME_PATTERN = /^(\d{1,2})時(?:(\d{1,2})分)?$/;

const readTimeText = (text: string): string | null => {
  const match = TIME_PATTERN.exec(text);
  if (match) {
    if (match[3] !== undefined && Number(match[3]) !== 0) {
      return null;
    }
    let hours = Number(match[1]);
    const meridiem = match[4]?.toLowerCase().replace(/\./g, '');
    if (meridiem !== undefined) {
      if (hours < 1 || hours > 12) {
        return null;
      }
      hours = (hours % 12) + (meridiem === 'pm' ? 12 : 0);
    }
    return formatTimeParts(hours, Number(match[2]));
  }
  const japanese = JAPANESE_TIME_PATTERN.exec(text.replace(/\s+/g, ''));
  return japanese ? formatTimeParts(Number(japanese[1]), Number(japanese[2] ?? 0)) : null;
};

/**
 * 時刻の値を 'HH:mm' へ(読めなければ '')。Date は端末の時刻。
 */
export const toTimeValue = (value: unknown): string => {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? '' : `${pad2(value.getHours())}:${pad2(value.getMinutes())}`;
  }
  if (typeof value !== 'string') {
    return '';
  }
  const text = toHalfWidthDateTimeText(value).replace(/：/g, ':');
  return text === '' ? '' : (readTimeText(text) ?? '');
};

// 年 / 月 / 日(区切りは - / .)。
const DATE_PART_PATTERN = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/;

// 年 / 月 / 日が暦にあるなら 'YYYY-MM-DD'。
export const formatDateParts = (year: number, month: number, day: number): string | null =>
  year >= 1000 && year <= 9999 && month >= 1 && month <= 12 && day >= 1 && day <= new Date(year, month, 0).getDate()
    ? `${year}-${pad2(month)}-${pad2(day)}`
    : null;

// 追加(1.11.0 の実アプリの点検 ED1-01): 月 / 日 / 年(米国の Excel の既定の形。date の列の貼り付けと同じく、2 桁の年は
//   00〜49 を 2000 年代、50〜99 を 1900 年代)。
const MDY_DATE_PART_PATTERN = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})$/;

const readDatePart = (text: string): string | null => {
  const match = DATE_PART_PATTERN.exec(text);
  if (match) {
    return formatDateParts(Number(match[1]), Number(match[2]), Number(match[3]));
  }
  const mdy = MDY_DATE_PART_PATTERN.exec(text);
  if (!mdy) {
    return null;
  }
  const writtenYear = Number(mdy[3]);
  const year = mdy[3]!.length === 2 ? (writtenYear < 50 ? 2000 + writtenYear : 1900 + writtenYear) : writtenYear;
  return formatDateParts(year, Number(mdy[1]), Number(mdy[2]));
};

/**
 * 日時の値を 'YYYY-MM-DDTHH:mm' へ(読めなければ '')。日付と時刻は T か空白でつなぐ。日付だけなら時刻は `defaultTime`
 * (既定 '00:00')。Date は端末の日時。
 */
export const toDateTimeValue = (value: unknown, defaultTime = '00:00'): string => {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime())
      ? ''
      : `${value.getFullYear()}-${pad2(value.getMonth() + 1)}-${pad2(value.getDate())}T${pad2(value.getHours())}:${pad2(value.getMinutes())}`;
  }
  if (typeof value !== 'string') {
    return '';
  }
  const text = toHalfWidthDateTimeText(value).replace(/：/g, ':');
  if (text === '') {
    return '';
  }
  const split = /^(\S+?)(?:T|\s+)(.+)$/.exec(text);
  const date = readDatePart(split ? split[1]! : text);
  if (date === null) {
    return '';
  }
  if (!split) {
    return `${date}T${toTimeValue(defaultTime) || '00:00'}`;
  }
  const time = readTimeText(split[2]!.trim());
  return time === null ? '' : `${date}T${time}`;
};

/**
 * 日時の値のセルの文字('YYYY-MM-DD HH:mm')。読めない値は undefined(呼ぶ側は値の文字のまま出す)。日付だけの値の時刻は
 * `defaultTime`(エディタの defaultTime。既定 '00:00')。
 */
// 変更(1.11.0 / レビュー EA-10): 日付だけの値は列の defaultTime で出します(エディタで開いて確定した値と同じ時刻)。
export const formatDateTimeText = (value: unknown, defaultTime?: string): string | undefined => {
  const normalized = toDateTimeValue(value, defaultTime);
  return normalized === '' ? undefined : normalized.replace('T', ' ');
};

// 既定のパーサ: 空(空白だけも)は null、読めればその形、読めなければ生の文字のまま(strict / 検査が印を付ける)。
export const parseTimeEditorValue = (raw: string): unknown => {
  if (raw.trim() === '') {
    return null;
  }
  return toTimeValue(raw) || raw;
};

export const parseDateTimeEditorValue = (raw: string, defaultTime?: string): unknown => {
  if (raw.trim() === '') {
    return null;
  }
  return toDateTimeValue(raw, defaultTime) || raw;
};