// 追加(1.17.0 / 2 つの条件): 列フィルターの記述子の「条件」まわりの読み方です。
//   - 2 つ目の条件(second)は、形が合い、1 つ目の条件があるときだけ読みます(絞り込み・要約・状態の検査・AI が同じ規則)。
//   - text / date の記述子の条件の種類(mode)は、省くか読めない値なら今までどおり「含む」です。
//   形の検査(isParsed*Shape)は applyState の検査(logic/gridState)と共有します。
import type {
  ColumnFilterJoin,
  ColumnFilterSecond,
  ColumnFilterValue,
  DateColumnFilterValue,
  ParsedDateFilter,
  ParsedNumberFilter,
  ParsedTextFilter,
  TextColumnFilterValue,
} from '../model/gridTypes.core';

const isRecord = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object';
const isFiniteNumber = (x: unknown): boolean => typeof x === 'number' && Number.isFinite(x);
const NUMBER_OPERATORS = new Set(['>', '>=', '<', '<=', '=', '!=']);
const TEXT_VALUE_MODES = new Set(['contains', 'equals', 'startsWith', 'endsWith']);
const DATE_VALUE_MODES = new Set(['onOrAfter', 'onOrBefore', 'equals', 'notEquals']);
const isBlankMode = (mode: unknown): boolean => mode === 'blank' || mode === 'notBlank';

// 数・文字・日付の条件の形です(null は受けない。null を許す所は呼び出し側で先に見る)。
export const isParsedNumberFilterShape = (x: unknown): x is ParsedNumberFilter => {
  if (!isRecord(x)) return false;
  if (x.mode === 'comparison') return NUMBER_OPERATORS.has(x.operator as string) && isFiniteNumber(x.value);
  if (x.mode === 'range') return isFiniteNumber(x.min) && isFiniteNumber(x.max);
  return isBlankMode(x.mode);
};

export const isParsedTextFilterShape = (x: unknown): x is ParsedTextFilter => {
  if (!isRecord(x)) return false;
  if (TEXT_VALUE_MODES.has(x.mode as string)) return typeof x.value === 'string';
  return isBlankMode(x.mode);
};

export const isParsedDateFilterShape = (x: unknown): x is ParsedDateFilter => {
  if (!isRecord(x)) return false;
  if (x.mode === 'range') return typeof x.from === 'string' && typeof x.to === 'string';
  if (DATE_VALUE_MODES.has(x.mode as string)) return typeof x.value === 'string';
  if (x.mode === 'preset') return typeof x.preset === 'string';
  return isBlankMode(x.mode);
};

export const isColumnFilterJoin = (x: unknown): x is ColumnFilterJoin => x === 'and' || x === 'or';

// text / date の記述子の条件の種類(省くか読めない値は「含む」)。
export const readTextFilterMode = (
  value: TextColumnFilterValue | DateColumnFilterValue,
): ParsedTextFilter['mode'] => {
  const mode = value.mode;
  return mode !== undefined && (TEXT_VALUE_MODES.has(mode) || isBlankMode(mode)) ? mode : 'contains';
};

// text / date の記述子の 1 つ目の条件を ParsedTextFilter の形で(値は trim。空白 / 空白でないは値を読まない)。
export const toParsedTextFilterFromTextValue = (
  value: TextColumnFilterValue | DateColumnFilterValue,
): ParsedTextFilter => {
  const mode = readTextFilterMode(value);
  if (mode === 'blank' || mode === 'notBlank') {
    return { mode };
  }
  return { mode, value: value.value.trim() };
};

// text / date の 1 つ目の条件があるか(空白 / 空白でないは値が空でもある)。
export const isTextLikeFirstConditionActive = (
  value: TextColumnFilterValue | DateColumnFilterValue,
): boolean => {
  const mode = readTextFilterMode(value);
  return mode === 'blank' || mode === 'notBlank' || value.value.trim().length > 0;
};

// 1 つ目の条件があるか(2 つ目を読む前提)。number は raw がある時点で条件(読めない式は「含む」)。
export const hasFirstColumnFilterCondition = (value: ColumnFilterValue): boolean => {
  switch (value.kind) {
    // 変更(1.17.0 の実アプリの点検 HF1-03 / HF3-01): 判定は parsed が正です(raw は表示の文)。parsed の無い記述子だけ raw の
    //   部分一致なので、raw が空なら条件なし(コードで raw: '' と組んだ記述子の 2 つ目を読まずに 1 つ目だけで絞っていた)。
    case 'number':
      return value.parsed !== null || value.raw.trim().length > 0;
    case 'numberSet':
    case 'textSet':
    case 'dateSet':
      return value.condition !== null;
    case 'text':
    case 'date':
      return isTextLikeFirstConditionActive(value);
    default:
      return false;
  }
};

type SecondConditionOf<V> = V extends { second?: ColumnFilterSecond<infer C> | undefined } ? C : never;

// 2 つ目の条件の形を記述子の種類で検査します(数 = number / numberSet、日付 = dateSet、ほかの文字 = text / textSet / date)。
const isSecondConditionShapeFor = (kind: ColumnFilterValue['kind'], condition: unknown): boolean => {
  switch (kind) {
    case 'number':
    case 'numberSet':
      return isParsedNumberFilterShape(condition);
    case 'dateSet':
      return isParsedDateFilterShape(condition);
    case 'text':
    case 'textSet':
    case 'date':
      return isParsedTextFilterShape(condition);
    default:
      return false;
  }
};

// 2 つ目の条件の形だけを見ます(1 つ目の有無は見ない)。applyState の検査が使います。
export const isColumnFilterSecondShape = (kind: ColumnFilterValue['kind'], second: unknown): boolean =>
  isRecord(second) && isColumnFilterJoin(second.join) && isSecondConditionShapeFor(kind, second.condition);

// 効いている 2 つ目の条件です(形が合わない・1 つ目が無い・2 つ目を持たない種類は null)。
export const readColumnFilterSecond = <V extends ColumnFilterValue>(
  value: V,
): ColumnFilterSecond<SecondConditionOf<V>> | null => {
  const second = (value as { second?: unknown }).second;
  if (second === undefined || second === null) {
    return null;
  }
  if (!isColumnFilterSecondShape(value.kind, second) || !hasFirstColumnFilterCondition(value)) {
    return null;
  }
  return second as ColumnFilterSecond<SecondConditionOf<V>>;
};

// 2 つの条件の述語をつなぎます(どちらかが無ければもう片方)。
export const joinConditionPredicates = <A extends unknown[]>(
  first: ((...args: A) => boolean) | null,
  second: ((...args: A) => boolean) | null,
  join: ColumnFilterJoin,
): ((...args: A) => boolean) | null => {
  if (first === null || second === null) {
    return first ?? second;
  }
  return join === 'or'
    ? (...args: A) => first(...args) || second(...args)
    : (...args: A) => first(...args) && second(...args);
};

// 2 つの条件の組み立て(フィルター画面の下書きから)。1 つ目が無く 2 つ目があれば 2 つ目を 1 つ目へ上げます(2 つ目が空なら
//   1 つ目だけ)。
export const composeConditionPair = <C>(
  first: C | null,
  second: C | null,
  join: ColumnFilterJoin,
): { condition: C | null; second: ColumnFilterSecond<C> | undefined } => {
  if (first === null) {
    return { condition: second, second: undefined };
  }
  return { condition: first, second: second === null ? undefined : { join, condition: second } };
};

// 2 つ目があれば記述子へ足します(無ければ second を書かない = 今までの記述子と同じ形)。
export const withSecondCondition = <V extends object, C>(
  value: V,
  second: ColumnFilterSecond<C> | undefined,
): V & { second?: ColumnFilterSecond<C> | undefined } => (second === undefined ? value : { ...value, second });

// text / date の記述子を条件から作ります(「含む」は mode を書かない = 今までの記述子と同じ形)。
export const toTextLikeColumnFilterValue = (
  kind: 'text' | 'date',
  parsed: ParsedTextFilter,
): TextColumnFilterValue | DateColumnFilterValue =>
  parsed.mode === 'contains'
    ? { kind, value: parsed.value }
    : { kind, value: 'value' in parsed ? parsed.value : '', mode: parsed.mode };

// text / date の記述子が「含む」以外の条件か 2 つ目を持つか(フィルター画面で条件の選択を出す)。
export const usesTextFilterOperators = (value: ColumnFilterValue | undefined): boolean =>
  value !== undefined &&
  (value.kind === 'text' || value.kind === 'date') &&
  (readTextFilterMode(value) !== 'contains' || readColumnFilterSecond(value) !== null);

// AI(/ai のことばで絞り込み・エージェントの道具)が変えない条件か(2 つ目の条件か、text / date の「含む」以外の条件)。
export const isAiFixedColumnFilter = (value: ColumnFilterValue): boolean =>
  readColumnFilterSecond(value) !== null || usesTextFilterOperators(value);

// 列に置ける条件の数(列の filterConditions > グリッドの filterConditions > 1)。select / set / custom は 1(効かない)。
export const resolveColumnFilterConditions = (
  filterType: string | undefined,
  columnValue: 1 | 2 | undefined,
  gridValue: 1 | 2 | undefined,
): 1 | 2 => {
  if (filterType === 'select' || filterType === 'set' || filterType === 'custom') {
    return 1;
  }
  return (columnValue ?? gridValue) === 2 ? 2 : 1;
};

// 型だけの宣言です(ブラウザに process は無く、利用側のバンドラが process.env.NODE_ENV を文字列へ置き換える)。
declare const process: { env: { NODE_ENV?: string } };
let warnedIgnoredConditions: Set<string> | null = null;
// 追加(1.17.0 / 2 つの条件): select / set / custom の列に filterConditions: 2 を書いたら開発時に 1 回だけ知らせます(効かない)。
//   グリッドの filterConditions はどの列にも掛かるので知らせません。呼び出す側も process.env.NODE_ENV で囲みます。
export const warnIgnoredFilterConditions = (
  columns: readonly { key: string; filterType?: string | undefined; filterConditions?: 1 | 2 | undefined }[],
): void => {
  if (process.env.NODE_ENV === 'production') {
    return;
  }
  for (const column of columns) {
    if (
      column.filterConditions !== 2 ||
      (column.filterType !== 'select' && column.filterType !== 'set' && column.filterType !== 'custom')
    ) {
      continue;
    }
    warnedIgnoredConditions ??= new Set();
    if (warnedIgnoredConditions.has(column.key)) {
      continue;
    }
    warnedIgnoredConditions.add(column.key);
    console.warn(
      `[spreadsheet-grid] 列 \`${column.key}\` の filterConditions: 2 は効きません(filterType '${column.filterType}' の列は条件が 1 つです)。\n` +
        `[spreadsheet-grid] filterConditions: 2 on column \`${column.key}\` has no effect (filterType '${column.filterType}' columns take one condition).`,
    );
  }
};