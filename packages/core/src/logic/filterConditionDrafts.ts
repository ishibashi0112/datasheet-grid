// 追加(1.17.0 / 2 つの条件): フィルター画面の 2 つ目の条件の下書きと、2 つの下書きから記述子を作る所です(React 版・Solid 版の
//   フィルター画面と engine/filterPopoverCommands が共有)。
//   - 2 つ目の条件の種類は 1 つ目と同じです(number / numberSet = 数、dateSet = 日付(プリセットも)、text / textSet / date = 文字)。
//   - 2 つ目が空なら保存しません(1 つ目だけ)。1 つ目が空で 2 つ目があれば、2 つ目を 1 つ目へ上げます(composeConditionPair)。
//   - number の raw は今までどおり 1 つ目の文です(2 つ目を含む文はチップと要約が作る)。
import type {
  ColumnFilterJoin,
  ColumnFilterSecond,
  ColumnFilterUiType,
  ColumnFilterValue,
  ParsedDateFilter,
  ParsedNumberFilter,
  ParsedTextFilter,
} from '../model/gridTypes.unbound';
import {
  composeConditionPair,
  readColumnFilterSecond,
  toParsedTextFilterFromTextValue,
  toTextLikeColumnFilterValue,
  withSecondCondition,
} from './columnFilterConditions';
import {
  DEFAULT_NUMBER_FILTER_DRAFT,
  buildParsedNumberFilterFromDraft,
  formatParsedNumberFilter,
  parsedNumberFilterToConditionDraft,
  type NumberFilterConditionDraft,
} from './numberFilterCondition';
import {
  DEFAULT_TEXT_FILTER_DRAFT,
  buildParsedTextFilterFromDraft,
  parsedTextFilterToConditionDraft,
  type TextFilterConditionDraft,
} from './textFilterCondition';
import {
  DEFAULT_DATE_FILTER_DRAFT,
  buildParsedDateFilterFromDraft,
  parsedDateFilterToConditionDraft,
  type DateFilterConditionDraft,
} from './dateFilterCondition';
import type { FilterLocaleText } from './localeTextFilters';

// 条件の欄の種類(2 つ目も同じ)。
export type FilterConditionEditorKind = 'number' | 'text' | 'date';

export const filterConditionEditorKindOf = (filterType: ColumnFilterUiType | null | undefined): FilterConditionEditorKind | null => {
  switch (filterType) {
    case 'number':
    case 'numberSet':
      return 'number';
    case 'dateSet':
      return 'date';
    case 'text':
    case 'textSet':
    case 'date':
      return 'text';
    default:
      return null;
  }
};

// 2 つ目の条件の下書きです(種類に合う 1 つだけが null でない)。
export type FilterSecondConditionDraft = {
  join: ColumnFilterJoin;
  number: NumberFilterConditionDraft | null;
  text: TextFilterConditionDraft | null;
  date: DateFilterConditionDraft | null;
};

// 「＋ 条件を追加」で出す 2 つ目(つなぎの既定は かつ = AG Grid と同じ)。
export const createSecondConditionDraft = (
  kind: FilterConditionEditorKind,
  join: ColumnFilterJoin = 'and',
): FilterSecondConditionDraft => ({
  join,
  number: kind === 'number' ? DEFAULT_NUMBER_FILTER_DRAFT : null,
  text: kind === 'text' ? DEFAULT_TEXT_FILTER_DRAFT : null,
  date: kind === 'date' ? DEFAULT_DATE_FILTER_DRAFT : null,
});

// 記述子の 2 つ目から下書きを作ります(フィルター画面を開いたとき)。無い・種類が合わなければ null。
export const readSecondConditionDraft = (
  filterType: ColumnFilterUiType | null | undefined,
  value: ColumnFilterValue | undefined,
): FilterSecondConditionDraft | null => {
  const kind = filterConditionEditorKindOf(filterType);
  // 記述子の種類と列の種類が同じときだけ(列の filterType を変えた後の古い記述子は読まない)。
  if (kind === null || value === undefined || value.kind !== filterType) {
    return null;
  }
  const second = readColumnFilterSecond(value);
  if (second === null) {
    return null;
  }
  return {
    join: second.join,
    number: kind === 'number' ? parsedNumberFilterToConditionDraft(second.condition as ParsedNumberFilter) : null,
    text: kind === 'text' ? parsedTextFilterToConditionDraft(second.condition as ParsedTextFilter) : null,
    date: kind === 'date' ? parsedDateFilterToConditionDraft(second.condition as ParsedDateFilter) : null,
  };
};

// text / date の記述子から条件の下書きを作ります(条件の選択を出すフィルター画面)。
export const textLikeValueToConditionDraft = (value: ColumnFilterValue | undefined): TextFilterConditionDraft =>
  value !== undefined && (value.kind === 'text' || value.kind === 'date')
    ? parsedTextFilterToConditionDraft(toParsedTextFilterFromTextValue(value))
    : DEFAULT_TEXT_FILTER_DRAFT;

// 2 つの下書きの条件(2 つ目は無い・空なら null)。
//   戻り値の型は書いておく(推論のままだと d.ts が import("..") の形になり、nodenext の利用側で読めない)。
export type ComposedFilterConditions<C> = { condition: C | null; second: ColumnFilterSecond<C> | undefined };
export const composeNumberConditions = (
  first: NumberFilterConditionDraft | null,
  second: FilterSecondConditionDraft | null,
): ComposedFilterConditions<ParsedNumberFilter> =>
  composeConditionPair<ParsedNumberFilter>(
    first === null ? null : buildParsedNumberFilterFromDraft(first),
    second?.number ? buildParsedNumberFilterFromDraft(second.number) : null,
    second?.join ?? 'and',
  );
export const composeTextConditions = (
  first: TextFilterConditionDraft | null,
  second: FilterSecondConditionDraft | null,
): ComposedFilterConditions<ParsedTextFilter> =>
  composeConditionPair<ParsedTextFilter>(
    first === null ? null : buildParsedTextFilterFromDraft(first),
    second?.text ? buildParsedTextFilterFromDraft(second.text) : null,
    second?.join ?? 'and',
  );
export const composeDateConditions = (
  first: DateFilterConditionDraft | null,
  second: FilterSecondConditionDraft | null,
): ComposedFilterConditions<ParsedDateFilter> =>
  composeConditionPair<ParsedDateFilter>(
    first === null ? null : buildParsedDateFilterFromDraft(first),
    second?.date ? buildParsedDateFilterFromDraft(second.date) : null,
    second?.join ?? 'and',
  );

// number の列(適用ボタン)の記述子。null = フィルターなし。
export const buildNumberColumnFilterValueFromDrafts = (
  first: NumberFilterConditionDraft | null,
  second: FilterSecondConditionDraft | null,
  texts?: FilterLocaleText,
): ColumnFilterValue | null => {
  const pair = composeNumberConditions(first, second);
  if (pair.condition === null) {
    return null;
  }
  return withSecondCondition(
    { kind: 'number' as const, raw: formatParsedNumberFilter(pair.condition, String, texts), parsed: pair.condition },
    pair.second,
  );
};

// text / date の列で条件の選択を出すとき(適用ボタン)の記述子。null = フィルターなし。
export const buildTextLikeColumnFilterValueFromDrafts = (
  kind: 'text' | 'date',
  first: TextFilterConditionDraft | null,
  second: FilterSecondConditionDraft | null,
): ColumnFilterValue | null => {
  const pair = composeTextConditions(first, second);
  if (pair.condition === null) {
    return null;
  }
  return withSecondCondition(toTextLikeColumnFilterValue(kind, pair.condition), pair.second);
};