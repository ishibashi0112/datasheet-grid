// 追加(1.17.0 / 見出しのフィルター欄): 欄の文字と列フィルターの記述子の読み書きです(React 版と Solid 版で共有)。
//   - 欄の種類は列のフィルターの種類で決まります(文字 / 数の式 / 日付の式 / 選ぶ型はフィルター画面を開くボタン)。
//   - 記述子 → 欄の文字: 数は式(`>=1000`・`10..20`)、日付も式(`>=2026-12-01`)、文字は値。欄で表せない条件
//     (2 つ目の条件・日付のプリセット・条件のボタンの無い欄での「含む」以外・空白 / 空白でない・種類の合わない記述子)は
//     読み取り専用の要約です。
//   - 欄の文字 → 記述子: 読めない式は「読めない」(適用しない)。複合(numberSet / textSet / dateSet)の列は条件だけを書き、
//     選んだ値(set)は残します。空にすると条件を外します(選んだ値も無ければ列のフィルターを外す)。
//   条件のボタン(headerFilters={{ operators: true }})の列は、欄に値だけを打ち(範囲は `10..20`)、条件はボタンで選びます。
import type {
  ColumnFilterUiType,
  ColumnFilterValue,
  GridColumn,
  GridLocaleText,
  ParsedDateFilter,
  ParsedNumberFilter,
  ParsedTextFilter,
} from '../model/gridTypes.unbound';
import { readColumnFilterSecond, readTextFilterMode, toTextLikeColumnFilterValue } from './columnFilterConditions';
import { readTypedDate } from './dateTimeEditor';
import { parseNumberText } from './editorValues';
import { formatParsedNumberFilter, type NumberFilterOperator } from './numberFilterCondition';
import type { TextFilterOperator } from './textFilterCondition';
import type { DateFilterOperator } from './dateFilterCondition';
import { formatLocaleText, type FilterLocaleText, type FilterOperatorLocaleTextKey } from './localeTextFilters';
import { createColumnFilterDescribeOptions, describeColumnFilterValue } from './filterSummary';

// 欄の種類です('choice' = select / set の列。欄ではなくフィルター画面を開くボタン)。
export type HeaderFilterField = 'text' | 'number' | 'date';

export const resolveHeaderFilterField = (filterType: ColumnFilterUiType): HeaderFilterField | 'choice' => {
  switch (filterType) {
    case 'number':
    case 'numberSet':
      return 'number';
    case 'dateSet':
      return 'date';
    case 'select':
    case 'set':
      return 'choice';
    // 'date' は今の date の部分一致(文字の欄)です。
    case 'text':
    case 'textSet':
    case 'date':
    case 'custom':
    default:
      return 'text';
  }
};

// 条件のボタンの条件です(フィルター画面の演算子と同じ ID)。
export type HeaderFilterOperator = NumberFilterOperator | TextFilterOperator | DateFilterOperator;

// 条件のボタンの一覧(フィルター画面と同じ並び。日付のプリセットはフィルター画面で選ぶ)。
const NUMBER_OPERATORS: readonly NumberFilterOperator[] = ['gte', 'gt', 'lte', 'lt', 'eq', 'ne', 'between', 'blank', 'notBlank'];
const TEXT_OPERATORS: readonly TextFilterOperator[] = ['contains', 'equals', 'startsWith', 'endsWith', 'blank', 'notBlank'];
const DATE_OPERATORS: readonly DateFilterOperator[] = ['equals', 'notEquals', 'onOrAfter', 'onOrBefore', 'range', 'blank', 'notBlank'];

export const headerFilterOperatorsFor = (field: HeaderFilterField): readonly HeaderFilterOperator[] =>
  field === 'number' ? NUMBER_OPERATORS : field === 'date' ? DATE_OPERATORS : TEXT_OPERATORS;

// 条件のボタンの既定(何も条件が無い欄)。文字は含む、数と日付は「等しい」(値だけを打つと等しい = 式の欄と同じ)。
export const defaultHeaderFilterOperator = (field: HeaderFilterField): HeaderFilterOperator =>
  field === 'number' ? 'eq' : field === 'date' ? 'equals' : 'contains';

// 値を打たない条件(空白 / 空白でない)か。
export const isValuelessHeaderFilterOperator = (operator: HeaderFilterOperator): boolean =>
  operator === 'blank' || operator === 'notBlank';

// 条件のボタンに出す記号です(言語によらない。文字の条件と範囲は文言の表の短い名前を使う)。
export const HEADER_FILTER_OPERATOR_SYMBOLS: Readonly<Partial<Record<HeaderFilterOperator, string>>> = {
  eq: '=',
  ne: '≠',
  gte: '≥',
  gt: '>',
  lte: '≤',
  lt: '<',
  equals: '=',
  notEquals: '≠',
  onOrAfter: '≥',
  onOrBefore: '≤',
};

// 条件の名前の文言のキー(条件のボタンの読み上げと一覧。フィルター画面の演算子と同じ文言)。
export const HEADER_FILTER_OPERATOR_LABEL_KEYS: Readonly<Record<HeaderFilterOperator, FilterOperatorLocaleTextKey>> = {
  eq: 'operatorEquals',
  ne: 'operatorNotEquals',
  gte: 'operatorGreaterThanOrEqual',
  gt: 'operatorGreaterThan',
  lte: 'operatorLessThanOrEqual',
  lt: 'operatorLessThan',
  between: 'operatorBetween',
  contains: 'operatorContains',
  equals: 'operatorEquals',
  notEquals: 'operatorNotEquals',
  startsWith: 'operatorStartsWith',
  endsWith: 'operatorEndsWith',
  onOrAfter: 'operatorOnOrAfter',
  onOrBefore: 'operatorOnOrBefore',
  range: 'operatorBetween',
  blank: 'operatorBlank',
  notBlank: 'operatorNotBlank',
};

// ── 式の読み方 ──────────────────────────

// 全角の英数記号を半角へ(＞＝１０００ → >=1000)。比べる記号の ≧ ≦ ≠ <> も読む。
const FULL_WIDTH_ASCII_PATTERN = /[！-～]/g;
const toHalfWidth = (raw: string): string =>
  raw
    .replace(FULL_WIDTH_ASCII_PATTERN, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/\u3000/g, ' ')
    .replace(/。/g, '.')
    .trim();

type ExpressionOperator = '=' | '!=' | '>' | '>=' | '<' | '<=';
const OPERATOR_PREFIX = /^(<=|>=|<>|!=|==|=|<|>|≧|≦|≠|≥|≤)\s*/;
const normalizeOperator = (symbol: string): ExpressionOperator => {
  switch (symbol) {
    case '>=':
    case '≧':
    case '≥':
      return '>=';
    case '<=':
    case '≦':
    case '≤':
      return '<=';
    case '<>':
    case '!=':
    case '≠':
      return '!=';
    case '>':
      return '>';
    case '<':
      return '<';
    default:
      return '=';
  }
};
// 範囲の区切り(..・〜・~)。先頭の「-」(負の数)と混ざらないよう、区切りの前後は何でもよい形で 1 回だけ分けます。
const RANGE_SEPARATOR = /^(.*?)\s*(?:\.\.|〜|～|~)\s*(.*)$/;

type ExpressionParts =
  | { kind: 'comparison'; operator: ExpressionOperator; explicit: boolean; text: string }
  | { kind: 'range'; from: string; to: string };

const splitExpression = (raw: string): ExpressionParts | null => {
  const text = toHalfWidth(raw);
  if (text === '') {
    return null;
  }
  const prefix = OPERATOR_PREFIX.exec(text);
  if (prefix) {
    return { kind: 'comparison', operator: normalizeOperator(prefix[1]!), explicit: true, text: text.slice(prefix[0].length).trim() };
  }
  const range = RANGE_SEPARATOR.exec(text);
  if (range) {
    return { kind: 'range', from: range[1]!.trim(), to: range[2]!.trim() };
  }
  return { kind: 'comparison', operator: '=', explicit: false, text };
};

// 数の式を読みます。空は null、読めなければ 'invalid'。
//   1000(等しい)・>1000・>=・<・<=・!= / <>・10..20(片側だけなら 以上 / 以下)。全角と 3 桁区切りも読む。
export const parseHeaderNumberExpression = (raw: string): ParsedNumberFilter | null | 'invalid' => {
  const parts = splitExpression(raw);
  if (parts === null) {
    return null;
  }
  if (parts.kind === 'range') {
    const from = parts.from === '' ? null : parseNumberText(parts.from);
    const to = parts.to === '' ? null : parseNumberText(parts.to);
    if ((parts.from !== '' && from === null) || (parts.to !== '' && to === null) || (from === null && to === null)) {
      return 'invalid';
    }
    if (from !== null && to !== null) {
      return { mode: 'range', min: Math.min(from, to), max: Math.max(from, to) };
    }
    return from !== null ? { mode: 'comparison', operator: '>=', value: from } : { mode: 'comparison', operator: '<=', value: to! };
  }
  const value = parseNumberText(parts.text);
  if (value === null) {
    return 'invalid';
  }
  return { mode: 'comparison', operator: parts.operator, value };
};

// 日付の式を読みます。空は null、読めなければ 'invalid'。
//   2026-12-01(等しい)・>=(以降)・<=(以前)・!=・a..b(範囲。片側だけなら 以降 / 以前)。日付は日付のエディタと同じ読み方
//   (12/5・2026/12/5・20261205 など。年が無ければ today の年)。> と < は日付の条件に無いので読めない。
export const parseHeaderDateExpression = (raw: string, today: Date): ParsedDateFilter | null | 'invalid' => {
  const parts = splitExpression(raw);
  if (parts === null) {
    return null;
  }
  const readDate = (text: string): string | null => {
    const value = readTypedDate(text, today);
    return value === null || value === '' ? null : value;
  };
  if (parts.kind === 'range') {
    const from = parts.from === '' ? null : readDate(parts.from);
    const to = parts.to === '' ? null : readDate(parts.to);
    if ((parts.from !== '' && from === null) || (parts.to !== '' && to === null) || (from === null && to === null)) {
      return 'invalid';
    }
    if (from !== null && to !== null) {
      return from <= to ? { mode: 'range', from, to } : { mode: 'range', from: to, to: from };
    }
    return from !== null ? { mode: 'onOrAfter', value: from } : { mode: 'onOrBefore', value: to! };
  }
  if (parts.operator === '>' || parts.operator === '<') {
    return 'invalid';
  }
  const value = readDate(parts.text);
  if (value === null) {
    return 'invalid';
  }
  const mode = parts.operator === '>=' ? 'onOrAfter' : parts.operator === '<=' ? 'onOrBefore' : parts.operator === '!=' ? 'notEquals' : 'equals';
  return { mode, value };
};

// ── 記述子 → 欄 ─────────────────────────

const NUMBER_OPERATOR_BY_COMPARISON: Record<ExpressionOperator, NumberFilterOperator> = {
  '=': 'eq',
  '!=': 'ne',
  '>': 'gt',
  '>=': 'gte',
  '<': 'lt',
  '<=': 'lte',
};
const COMPARISON_BY_NUMBER_OPERATOR: Partial<Record<HeaderFilterOperator, ExpressionOperator>> = {
  eq: '=',
  ne: '!=',
  gt: '>',
  gte: '>=',
  lt: '<',
  lte: '<=',
};
const EXPRESSION_PREFIX: Record<ExpressionOperator, string> = { '=': '', '!=': '!=', '>': '>', '>=': '>=', '<': '<', '<=': '<=' };

// 欄の今の見え方です。input = 打てる欄(operator は条件のボタンの今の条件。ボタンの無い欄は null)、summary = 読み取り専用の要約
//   (文は呼び出し側が describeColumnFilterValue で作る)。
export type HeaderFilterView =
  | { type: 'input'; text: string; operator: HeaderFilterOperator | null }
  | { type: 'summary' };

const numberToView = (parsed: ParsedNumberFilter, withOperators: boolean): HeaderFilterView => {
  if (parsed.mode === 'blank' || parsed.mode === 'notBlank') {
    return withOperators ? { type: 'input', text: '', operator: parsed.mode } : { type: 'summary' };
  }
  if (parsed.mode === 'range') {
    return { type: 'input', text: `${parsed.min}..${parsed.max}`, operator: withOperators ? 'between' : null };
  }
  return withOperators
    ? { type: 'input', text: String(parsed.value), operator: NUMBER_OPERATOR_BY_COMPARISON[parsed.operator] }
    : { type: 'input', text: `${EXPRESSION_PREFIX[parsed.operator]}${parsed.value}`, operator: null };
};

const dateToView = (parsed: ParsedDateFilter, withOperators: boolean): HeaderFilterView => {
  switch (parsed.mode) {
    case 'preset':
      return { type: 'summary' };
    case 'blank':
    case 'notBlank':
      return withOperators ? { type: 'input', text: '', operator: parsed.mode } : { type: 'summary' };
    case 'range':
      return { type: 'input', text: `${parsed.from}..${parsed.to}`, operator: withOperators ? 'range' : null };
    default: {
      if (withOperators) {
        return { type: 'input', text: parsed.value, operator: parsed.mode };
      }
      const prefix = parsed.mode === 'onOrAfter' ? '>=' : parsed.mode === 'onOrBefore' ? '<=' : parsed.mode === 'notEquals' ? '!=' : '';
      return { type: 'input', text: `${prefix}${parsed.value}`, operator: null };
    }
  }
};

const textToView = (parsed: ParsedTextFilter, withOperators: boolean): HeaderFilterView => {
  if (!withOperators) {
    return parsed.mode === 'contains' ? { type: 'input', text: parsed.value, operator: null } : { type: 'summary' };
  }
  return { type: 'input', text: 'value' in parsed ? parsed.value : '', operator: parsed.mode };
};

// 記述子(無ければ undefined)から欄の見え方を決めます。field は列の欄の種類('choice' の列では呼ばない)。
export const describeHeaderFilterView = (
  value: ColumnFilterValue | undefined,
  field: HeaderFilterField,
  withOperators: boolean,
): HeaderFilterView => {
  const emptyView: HeaderFilterView = { type: 'input', text: '', operator: withOperators ? defaultHeaderFilterOperator(field) : null };
  if (value === undefined) {
    return emptyView;
  }
  // 2 つ目の条件は欄で表せない。
  if (readColumnFilterSecond(value) !== null) {
    return { type: 'summary' };
  }
  switch (value.kind) {
    case 'number':
      if (field !== 'number' || value.parsed === null) {
        return { type: 'summary' };
      }
      return numberToView(value.parsed, withOperators);
    case 'numberSet':
      if (field !== 'number') {
        return { type: 'summary' };
      }
      return value.condition === null ? emptyView : numberToView(value.condition, withOperators);
    case 'dateSet':
      if (field !== 'date') {
        return { type: 'summary' };
      }
      return value.condition === null ? emptyView : dateToView(value.condition, withOperators);
    case 'textSet':
      if (field !== 'text') {
        return { type: 'summary' };
      }
      return value.condition === null ? emptyView : textToView(value.condition, withOperators);
    case 'text':
    case 'date': {
      if (field !== 'text') {
        return { type: 'summary' };
      }
      const mode = readTextFilterMode(value);
      return textToView(mode === 'blank' || mode === 'notBlank' ? { mode } : { mode, value: value.value.trim() }, withOperators);
    }
    case 'custom':
      // custom は利用側の filterFn が読む自由な形。文字の値だけを欄に出します(条件のボタンは使わない)。
      return field === 'text' && typeof value.value === 'string' && !withOperators
        ? { type: 'input', text: value.value, operator: null }
        : { type: 'summary' };
    default:
      return { type: 'summary' };
  }
};

// 記述子 → 欄の文字(欄で表せないときは null)。ほかの所で条件が変わったときの書き直しと、欄を離れたときの戻しに使います。
export const headerFilterTextOf = (
  value: ColumnFilterValue | undefined,
  field: HeaderFilterField,
  withOperators: boolean,
): string | null => {
  const view = describeHeaderFilterView(value, field, withOperators);
  return view.type === 'input' ? view.text : null;
};

// ── 欄 → 記述子 ─────────────────────────

export type HeaderFilterReadResult =
  // 列のフィルターを外す。
  | { type: 'clear' }
  // この記述子にする(今と同じなら呼び出し側が何もしない)。
  | { type: 'set'; value: ColumnFilterValue }
  // 読めない(適用しない)。
  | { type: 'invalid' };

export type HeaderFilterReadInput = {
  field: HeaderFilterField;
  // 列のフィルターの種類('auto' は推定した後の種類)。
  filterType: ColumnFilterUiType;
  // 条件のボタンの今の条件(ボタンの無い欄は null)。
  operator: HeaderFilterOperator | null;
  text: string;
  // 今の記述子(複合の列で選んだ値を残すため)。
  current: ColumnFilterValue | undefined;
  // number の raw(フィルター画面と同じ文)を作る文言。
  texts?: FilterLocaleText;
  // 年の無い日付(12/5)の年。
  today: Date;
};

// 数の条件(ボタンの条件 + 値)を読みます。値に記号や範囲が書いてあればそちらを使います(式の欄と同じ)。
const readNumberCondition = (operator: HeaderFilterOperator | null, text: string): ParsedNumberFilter | null | 'invalid' => {
  if (operator !== null && isValuelessHeaderFilterOperator(operator)) {
    return { mode: operator as 'blank' | 'notBlank' };
  }
  const parts = splitExpression(text);
  if (parts === null) {
    return null;
  }
  if (operator === null || parts.kind === 'range' || parts.explicit) {
    return parseHeaderNumberExpression(text);
  }
  if (operator === 'between') {
    // 範囲の条件に 1 つだけ打った: 読めない(10..20 の形を案内する)。
    return 'invalid';
  }
  const value = parseNumberText(parts.text);
  if (value === null) {
    return 'invalid';
  }
  return { mode: 'comparison', operator: COMPARISON_BY_NUMBER_OPERATOR[operator] ?? '=', value };
};

const readDateCondition = (operator: HeaderFilterOperator | null, text: string, today: Date): ParsedDateFilter | null | 'invalid' => {
  if (operator !== null && isValuelessHeaderFilterOperator(operator)) {
    return { mode: operator as 'blank' | 'notBlank' };
  }
  const parts = splitExpression(text);
  if (parts === null) {
    return null;
  }
  if (operator === null || parts.kind === 'range' || parts.explicit) {
    return parseHeaderDateExpression(text, today);
  }
  if (operator === 'range') {
    return 'invalid';
  }
  const value = readTypedDate(parts.text, today);
  if (value === null || value === '') {
    return 'invalid';
  }
  const mode = operator === 'notEquals' || operator === 'onOrAfter' || operator === 'onOrBefore' ? operator : 'equals';
  return { mode, value };
};

const readTextCondition = (operator: HeaderFilterOperator | null, text: string): ParsedTextFilter | null => {
  if (operator !== null && isValuelessHeaderFilterOperator(operator)) {
    return { mode: operator as 'blank' | 'notBlank' };
  }
  const value = text.trim();
  if (value === '') {
    return null;
  }
  const mode = operator === 'equals' || operator === 'startsWith' || operator === 'endsWith' ? operator : 'contains';
  return { mode, value };
};

// 複合の列: 条件を書き、選んだ値は残す(条件も選んだ値も無ければ外す)。
const withComboCondition = <V extends { condition: unknown; set: unknown; second?: unknown }>(
  base: V,
  condition: V['condition'],
): HeaderFilterReadResult => {
  if (condition === null && base.set === null) {
    return { type: 'clear' };
  }
  const next = { ...base, condition } as V;
  // 欄から書くときは 2 つ目の条件は無い(2 つ目のある列は要約で、打てない)。
  delete (next as { second?: unknown }).second;
  return { type: 'set', value: next as unknown as ColumnFilterValue };
};

export const readHeaderFilterInput = ({
  field,
  filterType,
  operator,
  text,
  current,
  texts,
  today,
}: HeaderFilterReadInput): HeaderFilterReadResult => {
  if (field === 'number') {
    const parsed = readNumberCondition(operator, text);
    if (parsed === 'invalid') {
      return { type: 'invalid' };
    }
    if (filterType === 'numberSet') {
      const base = current?.kind === 'numberSet' ? current : { kind: 'numberSet' as const, condition: null, set: null };
      return withComboCondition(base, parsed);
    }
    return parsed === null
      ? { type: 'clear' }
      : { type: 'set', value: { kind: 'number', raw: formatParsedNumberFilter(parsed, String, texts), parsed } };
  }
  if (field === 'date') {
    const parsed = readDateCondition(operator, text, today);
    if (parsed === 'invalid') {
      return { type: 'invalid' };
    }
    const base = current?.kind === 'dateSet' ? current : { kind: 'dateSet' as const, condition: null, set: null };
    return withComboCondition(base, parsed);
  }
  const parsed = readTextCondition(operator, text);
  if (filterType === 'textSet') {
    const base = current?.kind === 'textSet' ? current : { kind: 'textSet' as const, condition: null, set: null };
    return withComboCondition(base, parsed);
  }
  if (parsed === null) {
    return { type: 'clear' };
  }
  if (filterType === 'custom') {
    return { type: 'set', value: { kind: 'custom', value: 'value' in parsed ? parsed.value : '' } };
  }
  // 「含む」は mode を書かない(今までの記述子と同じ形)。
  return { type: 'set', value: toTextLikeColumnFilterValue(filterType === 'date' ? 'date' : 'text', parsed) };
};

// ── 選ぶ型の列(select / set)の要約 ──────────────

export type HeaderFilterChoiceTexts = {
  headerFilterAll: string;
  // 選んだ数('{count} 件')。
  formatSelected: (count: number) => string;
  // ほかの形(除外・種類の合わない記述子)の要約。
  describe: (value: ColumnFilterValue) => string;
  // select の値 → 表示(列の候補のラベル)。
  labelOf: (value: string) => string | undefined;
};

export const describeHeaderFilterChoice = (value: ColumnFilterValue | undefined, texts: HeaderFilterChoiceTexts): string => {
  if (value === undefined) {
    return texts.headerFilterAll;
  }
  if (value.kind === 'select') {
    return texts.labelOf(value.value) ?? value.value;
  }
  if (value.kind === 'set' && (value.mode ?? 'include') === 'include') {
    return texts.formatSelected(value.values.length);
  }
  return texts.describe(value);
};

// 要約の欄と選ぶ型のボタンの文(描く側が使う。React 版と Solid 版で共有)。要約はチップと同じ文、選ぶ型は「すべて」/ 選んだ名前 /
//   「3 件」。select / set の値は列の候補のラベル、数は列の valueFormatter で出します(チップと同じ)。
export const describeHeaderFilterText = <T,>(
  column: GridColumn<T>,
  value: ColumnFilterValue | undefined,
  kind: 'summary' | 'choice',
  texts: FilterLocaleText & Readonly<Pick<GridLocaleText, 'headerFilterAll' | 'headerFilterSelected'>>,
): string => {
  const options = createColumnFilterDescribeOptions(column, texts);
  if (kind === 'summary') {
    return value === undefined ? '' : describeColumnFilterValue(value, options);
  }
  return describeHeaderFilterChoice(value, {
    headerFilterAll: texts.headerFilterAll,
    formatSelected: (count) => formatLocaleText(texts.headerFilterSelected, { count }),
    describe: (current) => describeColumnFilterValue(current, options),
    labelOf: (current) => options.labelOf?.(current),
  });
};