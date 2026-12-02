// 追加(editor 基盤): エディタ commit / ペースト / クリアで共有する
//   「文字列 → セル値」パース解決と、単一セル書き込みの rows 再構築の純粋ロジックです。
//   従来は各経路(useGridEditController / clipboard / clearCells / renderCell setValue)が
//   個別に parseClipboardValue 分岐と rows.map を持っていたため、ここへ集約します。
import type { GridColumn, GridColumnEditor } from '../model/gridTypes.unbound';
import { setCellValue } from '../utils/permissions';
import { parseCheckboxEditorValue } from './checkboxEditor';
import { isSelectLabelEditor, readSelectLabelText, resolveSelectLabelParser } from './selectLabels';
import { hasRowEditor, resolveColumnEditor } from './columnEditor';
import { parseDateTimeEditorValue, parseTimeEditorValue, toDateTimeValue, toTimeValue } from './dateTimeValues';
import { isMultiSelectEditor, isSameMultiSelectValue, parseMultiSelectCellText } from './multiSelect';

// 追加(全角数値): 数値として読む前に、全角の数字・符号・小数点・スペース(全角の英数字・記号 U+FF01〜U+FF5E と
//   U+3000 を半角へ)、IME のひらがな入力で「-」キーから入る長音「ー」やマイナス記号「−」、句読点の設定が「、。」の
//   IME で「.」「,」キーから入る「。」「、」、3 桁区切りのカンマ(「1,234」「１，２３４」)を半角の数値表記へ寄せます。
//   NFKC は使いません(「①」→ 1、「10⁵」→ 105 のように別の数に化けるため)。数値として読めるかは呼び出し側(Number)が
//   判定します(寄せた結果が数値でなければ元の文字列を使う)。3 桁区切りは先頭が 0 でないときだけ(「0,500」は欧州式の
//   小数かコードの可能性があるため数値にしない)。
const FULL_WIDTH_ASCII_PATTERN = /[\uFF01-\uFF5E]/g;
const NUMBER_DASH_PATTERN = /[ー−‐‑ｰ]/g;
const THOUSANDS_SEPARATED_PATTERN = /^[+-]?[1-9]\d{0,2}(?:,\d{3})+(?:\.\d+)?$/;

export const normalizeNumberText = (raw: string): string => {
  const text = raw
    .replace(FULL_WIDTH_ASCII_PATTERN, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/\u3000/g, ' ')
    .replace(/。/g, '.')
    .replace(/、/g, ',')
    .trim()
    .replace(NUMBER_DASH_PATTERN, '-');
  return THOUSANDS_SEPARATED_PATTERN.test(text) ? text.replace(/,/g, '') : text;
};

// 追加(1.0.2 / レビュー QA-5): date エディタに文字から打ち始めた(J-12)文字列を、日付として読む前に寄せます。IME をオンのまま
//   打つと入る全角の数字・記号(「２０２６／３／１５」)、長音「ー」やマイナス記号(「2026ー3ー15」)を半角へ、「2026年3月15日」の
//   年 / 月を「/」へ、日を消します。読めるかどうかは toDateInputValue が決めます(数字だけの「20260315」は読まない = 貼り付けと同じ)。
//   打った文字の確定だけで使い、貼り付けとパーサの読み方は変えません。
export const normalizeTypedDateText = (raw: string): string =>
  raw
    .replace(FULL_WIDTH_ASCII_PATTERN, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/\u3000/g, ' ')
    .replace(NUMBER_DASH_PATTERN, '-')
    .replace(/\s*[年月]\s*/g, '/')
    .replace(/\s*日\s*$/, '')
    .trim();

// 追加(全角数値): 文字列を数値として読みます(normalizeNumberText を通す)。読めない / 空白だけ / 非有限は null。
export const parseNumberText = (raw: string): number | null => {
  const text = normalizeNumberText(raw);
  if (text === '') {
    return null;
  }
  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed : null;
};

// 追加(全角数値): number エディタ(<input type="number">)の初期値に渡す半角の文字列です。数値として読めなければ
//   null。type="number" が受け付けない書き方("1." / ".5" / "+5" / "0x1F" など。value に入れると空になる)は
//   読んだ数値を文字列に戻して渡します。
const HTML_FLOAT_PATTERN = /^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/;

export const toNumberInputText = (raw: string): string | null => {
  const parsed = parseNumberText(raw);
  if (parsed === null) {
    return null;
  }
  const text = normalizeNumberText(raw);
  return HTML_FLOAT_PATTERN.test(text) ? text : String(parsed);
};

// 追加(数値の打ち始め): 数値の書き始めだが、まだ数値ではない文字列("-" / "+" / "." / "-." / "+.")か。印字キーの
//   「-」「.」で number エディタを開いたときの初期値がこれです。type="number" の input は value に入れると空にする
//   (続けて「5」と打つと「5」になり、マイナスが落ちる)ため、number エディタはこのときだけ type="text" で開きます。
const NUMBER_PREFIX_PATTERN = /^[+-]?\.?$/;

export const isNumberInputPrefix = (text: string): boolean => text !== '' && NUMBER_PREFIX_PATTERN.test(text);

// 追加(editor: number): number エディタの既定パーサです。mark 思想(不正値も一旦受け入れて
//   表示側で警告)に合わせ、パース不可の文字列は破壊せずそのまま返します。
//   '' → null / 有限数値文字列 → number / それ以外 → 生文字列のまま。
// 変更(全角数値): 全角の数字・符号・小数点と 3 桁区切りも数値として読みます(normalizeNumberText)。空白だけの
//   文字列は null(従来は Number('  ') = 0 で 0 になっていた)。
const parseNumberEditorValue = (raw: string): unknown => {
  if (raw.trim() === '') {
    return null;
  }
  return parseNumberText(raw) ?? raw;
};

// 追加(editor: date): Date を 'YYYY-MM-DD'(ローカル日付)へ整形します。
const formatDateParts = (date: Date): string => {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// 追加(dogfood DF-19): 数字だけの文字列(Excel の日付のシリアル値「45678」/ 数量「5」/ 年だけ「2026」)は日付として
//   読みません。Date.parse に任せると、Chrome では「45678」が 45678-01-01、「5」が 2001-05-01 になっていました
//   (ブラウザで結果も違う)。数値の値(12345)を日付として読まないのと同じ扱いです。
const DIGITS_ONLY = /^\s*[+-]?\d+\s*$/;

// 追加(editor: date): セル生値を <input type="date"> の value('YYYY-MM-DD' | '')へ正規化します。
//   Date インスタンス / 'YYYY-MM-DD' 先頭の文字列(ISO 日時含む)/ Date.parse 可能な文字列を
//   受け付け、解釈できない値は ''(未入力扱い)を返します。
//   変更(dogfood DF-19): 数字だけの文字列と、Date.parse で年が 4 桁にならない文字列(「45678/1/2」等)は読めない値です。
//   変更(1.0.1 / 2026-11-09 実アプリの総点検 AP-01): 年が書かれていない文字列(「11/2」「Nov 1」)と、ありえない日付
//   (「2026/2/30」「2026-13-01」)も読めない値にします。Date.parse は年の無い文字列を 2001 年として、ありえない日付を
//   翌月へ繰り越して読むため(「11/2」が 2001-11-02、「2026/2/30」が 2026-03-02 になり、黙って違う日付が入っていた)。
//   数字で書いた日付(年 / 月 / 日、月 / 日 / 年)は自前で読み、それ以外(「Nov 1 2026」など)は Date.parse の結果の年が
//   数として書かれていて、日の数も書かれているときだけ受け取ります。
//   変更(1.0.1 のレビュー RA-4): 1.0.0 で読めていた 2 桁の年(「11/2/26」「9-Nov-26」。00〜49 は 2000 年代、50〜99 は
//   1900 年代 = Date.parse と同じ)と、日の無い月と年(「Nov 2026」→ その月の 1 日)はそのまま読みます。
const isValidDateParts = (year: number, month: number, day: number): boolean =>
  year >= 1000 &&
  year <= 9999 &&
  month >= 1 &&
  month <= 12 &&
  day >= 1 &&
  day <= new Date(year, month, 0).getDate();

const formatYmd = (year: number, month: number, day: number): string =>
  `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

// 年 / 月 / 日(区切りは - / .)。後ろに時刻などが続いてもよい。
const YMD_PREFIX = /^\s*(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?![\d])/;
// 月 / 日 / 年(Date.parse と同じく月が先。年は 4 桁か 2 桁)。
const MDY_PREFIX = /^\s*(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?![\d])/;

// 2 桁の年を 4 桁へ(Date.parse と同じく 00〜49 は 2000 年代、50〜99 は 1900 年代)。
const expandTwoDigitYear = (year: number): number => (year < 50 ? 2000 + year : 1900 + year);

const readNumericDate = (text: string): string | undefined => {
  const ymd = YMD_PREFIX.exec(text);
  if (ymd) {
    const [year, month, day] = [Number(ymd[1]), Number(ymd[2]), Number(ymd[3])];
    return isValidDateParts(year, month, day) ? formatYmd(year, month, day) : '';
  }
  const mdy = MDY_PREFIX.exec(text);
  if (mdy) {
    const [month, day, writtenYear] = [Number(mdy[1]), Number(mdy[2]), Number(mdy[3])];
    const year = mdy[3].length === 2 ? expandTwoDigitYear(writtenYear) : writtenYear;
    return isValidDateParts(year, month, day) ? formatYmd(year, month, day) : '';
  }
  return undefined;
};

// Date.parse で読んだ日付が、書かれた数と合っているか。年は 4 桁の数として書かれていること(書かれていないと
//   Date.parse は 2001 年などにする)。2 桁の年は、ほかに日の数も書かれているときだけ(「Nov 01」は年の無い文字列)。
//   日はその数が書かれていること(「Feb 30 2026」は 3 月 2 日に繰り越されるので、書かれた数に 2 が無い)。年のほかに数が
//   無いときは 1 日(「Nov 2026」)。
const matchesWrittenNumbers = (text: string, parsed: Date): boolean => {
  const year = parsed.getFullYear();
  if (year < 1000 || year > 9999) {
    return false;
  }
  const numbers = text.match(/\d+/g) ?? [];
  let yearIndex = numbers.findIndex((part) => part.length === 4 && Number(part) === year);
  if (yearIndex === -1 && numbers.length >= 2) {
    yearIndex = numbers.findLastIndex(
      (part) => part.length === 2 && expandTwoDigitYear(Number(part)) === year,
    );
  }
  if (yearIndex === -1) {
    return false;
  }
  const rest = numbers.filter((_, index) => index !== yearIndex);
  const day = parsed.getDate();
  if (rest.length === 0) {
    return day === 1;
  }
  return rest.some((part) => part.length <= 2 && Number(part) === day);
};

export const toDateInputValue = (value: unknown): string => {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? '' : formatDateParts(value);
  }
  if (typeof value === 'string' && value.trim() !== '') {
    if (DIGITS_ONLY.test(value)) {
      return '';
    }
    const numeric = readNumericDate(value);
    if (numeric !== undefined) {
      return numeric;
    }
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime()) || !matchesWrittenNumbers(value, parsed)) {
      return '';
    }
    return formatDateParts(parsed);
  }
  return '';
};

// 追加(1.3.0 / S8-02): 列フィルターの日付の入力欄(範囲の開始日 / 終了日・1 日)に打った文字を 'YYYY-MM-DD' へ読みます。
//   セルの date エディタに打ち始めた文字と同じ読み方です(全角の数字・記号、「2026年11月21日」、「2026.11.23」も読む)。
//   これまでは「2026/11/24」と「2026-11-24」の形しか読まず、同じ文字がセルでは日付になり、フィルターでは赤枠になっていました。
//   読めなければ null。
export const parseFilterDateText = (raw: string): string | null => {
  const value = toDateInputValue(normalizeTypedDateText(raw));
  return value === '' ? null : value;
};

// 追加(editor: date): date エディタの既定パーサです。'' → null / 解釈可能 → 'YYYY-MM-DD' へ
//   正規化(ペースト経由の '2026/07/14' 等も揃う)/ 解釈不可 → 生文字列のまま(mark が拾う)。
const parseDateEditorValue = (raw: string): unknown => {
  if (raw === '') {
    return null;
  }
  const normalized = toDateInputValue(raw);
  return normalized !== '' ? normalized : raw;
};

// editor の種類ごとの既定のパーサです(無い種類は undefined = 生の文字のまま)。
const resolveEditorParser = <T,>(editor: GridColumnEditor<T> | undefined): ((raw: string) => unknown) | undefined => {
  if (editor?.type === 'number') {
    return parseNumberEditorValue;
  }
  if (editor?.type === 'date') {
    return parseDateEditorValue;
  }
  if (editor?.type === 'checkbox') {
    return (raw) => parseCheckboxEditorValue(raw, editor);
  }
  // 追加(1.11.0 / 時刻と日時のエディタ): 'HH:mm' / 'YYYY-MM-DDTHH:mm' へそろえる(読めなければ生の文字のまま)。
  if (editor?.type === 'time') {
    return parseTimeEditorValue;
  }
  if (editor?.type === 'datetime') {
    return (raw) => parseDateTimeEditorValue(raw, editor.defaultTime);
  }
  return undefined;
};

// 列のパーサを解決します。明示指定の parseClipboardValue が常に勝ち、未指定なら
//   editor 種別の既定パーサ(なければ identity = 生文字列のまま)を供給します。
// 変更(1.11.0 / 行ごとのエディタ): editorForRow のある列は、読むたびにその行のエディタで決めます。
// 変更(1.11.0 / 複数選択): 複数選択の select の列は、区切りで分けて候補に当てた値の配列(logic/multiSelect)。separator は
//   localeText の multiSelectSeparator(「、」「,」「，」はいつも分ける)。
export const resolveCellParser = <T,>(
  column: GridColumn<T>,
  separator?: string,
): ((raw: string, row: T) => unknown) => {
  if (column.parseClipboardValue) {
    return column.parseClipboardValue;
  }
  if (hasRowEditor(column)) {
    return (raw, row) => {
      const editor = resolveColumnEditor(column, row);
      const multi = parseMultiSelectCellText(editor, raw, row, separator);
      if (multi !== undefined) {
        return multi;
      }
      if (isSelectLabelEditor(editor)) {
        return readSelectLabelText(column, raw, row);
      }
      const parse = resolveEditorParser(editor);
      return parse ? parse(raw) : raw;
    };
  }
  const staticEditor = resolveColumnEditor(column, undefined);
  if (isMultiSelectEditor(staticEditor)) {
    return (raw, row) => parseMultiSelectCellText(staticEditor, raw, row, separator) ?? raw;
  }
  // 追加(1.1.0 / AP-08): select エディタの `clipboard: 'label'` は、候補の label を value へ読み替えます。
  const selectLabelParser = resolveSelectLabelParser(column);
  if (selectLabelParser) {
    return selectLabelParser;
  }
  return resolveEditorParser(resolveColumnEditor(column, undefined)) ?? ((raw) => raw);
};

// commit 値の共通規則です: string なら列パーサを通し(組み込みエディタのドラフトは
//   常に文字列)、string 以外はドメイン値としてそのまま返します(カスタムエディタが
//   ctx.commit(123) のように型付きの値を直接確定するための経路)。
// 変更(1.1.0 / AP-08 の見直し): select エディタが確定するのは候補の value なので、`clipboard: 'label'` の読み替え(label を
//   先に見る)は通さず、1.0 と同じく値のまま書きます(ある候補の label が別の候補の value と同じ文字でも、選んだ候補の値になる)。
//   `parseClipboardValue` を書いた列は従来どおりそちらを通します。
export const parseCommittedValue = <T,>(
  column: GridColumn<T>,
  committedValue: unknown,
  row: T,
  separator?: string,
): unknown => {
  if (typeof committedValue !== 'string') {
    return committedValue;
  }
  if (!column.parseClipboardValue && isSelectLabelEditor(resolveColumnEditor(column, row))) {
    return committedValue;
  }
  return resolveCellParser(column, separator)(committedValue, row);
};

// 追加(1.0 前の最終チェック FC-09): 組み込みエディタをセルの値から開いたとき(F2 / Enter / ダブルクリック)の欄の文字列です。
//   text はセル値の文字列、number は数値の表記に直した文字列(直せなければセル値の文字列のまま = NumberCellEditor が text で
//   開く)、date は 'YYYY-MM-DD'(読めない値は '')。
// 変更(1.11.0 / 行ごとのエディタ): row を渡すと、editorForRow のある列もその行のエディタで決めます(無ければ列の editor)。
export const toEditorStartText = <T,>(column: GridColumn<T>, value: unknown, row?: T): string => {
  const editor = resolveColumnEditor(column, row);
  const type = editor?.type;
  if (type === 'date') {
    return toDateInputValue(value);
  }
  const text = String(value ?? '');
  // 追加(1.11.0 / 時刻と日時のエディタ): 読める値はそろえた形(エディタはそろえた値を確定する)。
  if (type === 'time') {
    return toTimeValue(value) || text;
  }
  if (editor?.type === 'datetime') {
    return toDateTimeValue(value, editor.defaultTime) || text;
  }
  if (type === 'number') {
    return toNumberInputText(text) ?? text;
  }
  return text;
};

// 追加(FC-09): 何も変えずに確定したか。そのときは書き込みません(date 列で時刻が消える / 読めない値が null になる /
//   数値 5 が文字列 '5' になる、効果の無い undo を積む、を防ぐ)。確定した値が今の値と同じ(Object.is)か、text / number /
//   date のエディタで欄の文字列がセルの値から開いたときのまま(toEditorStartText)なら「変えていない」とみなします。
//   select / checkbox / custom は値そのものを確定するので Object.is だけで比べます。
// 変更(1.11.0 / 行ごとのエディタ): row(編集している行)を渡すと、editorForRow のある列もその行のエディタで決めます。
export const isUnchangedEditorCommit = <T,>(
  column: GridColumn<T>,
  currentValue: unknown,
  committedValue: unknown,
  row?: T,
): boolean => {
  if (Object.is(committedValue, currentValue)) {
    return true;
  }
  const editor = resolveColumnEditor(column, row);
  // 追加(1.11.0 / 複数選択): 複数選択の列は中身で比べます(文字の確定 = 機能が無い構成の文字の入力欄は、読んだ値で)。
  if (isMultiSelectEditor(editor)) {
    const next = typeof committedValue === 'string' ? parseCommittedValue(column, committedValue, row as T) : committedValue;
    return isSameMultiSelectValue(currentValue, next);
  }
  const type = editor?.type;
  if (typeof committedValue !== 'string' || type === 'select' || type === 'checkbox' || type === 'custom') {
    return false;
  }
  return committedValue === toEditorStartText(column, currentValue, row);
};

// 単一セルの書き込みで rows を再構築します(該当 source 行のみ setCellValue で差し替え、
//   他行は参照を維持)。
export const writeRowsCell = <T,>(
  rows: T[],
  sourceRowIndex: number,
  column: GridColumn<T>,
  value: unknown,
): T[] =>
  rows.map((currentRow, index) =>
    index === sourceRowIndex
      ? setCellValue(currentRow, column, value)
      : currentRow,
  );