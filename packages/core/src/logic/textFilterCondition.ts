import type { ColumnFilterSecond, ParsedTextFilter } from '../model/gridTypes.unbound';
import { joinConditionPredicates } from './columnFilterConditions';
// 追加(filter-ext C): 候補連動(条件で Set 候補一覧を絞る)の単一値判定です。
//   行 predicate(compileParsedTextPredicate)と同一の意味論を共有します。
import { matchesParsedTextFilter } from './filtering';
import {
  DEFAULT_FILTER_LOCALE_TEXT,
  formatLocaleText,
  type FilterLocaleText,
  type FilterOperatorLocaleTextKey,
} from './localeTextFilters';

// 追加(filter-ext C): textSet(テキスト条件 AND 選択)の条件欄 UI 純ロジックです。
//   構造は numberFilterCondition.ts(数値版)と同型: popover が構造化 draft(演算子 + 値)を
//   持ち、ここで ParsedTextFilter へ合成・復元します。値は build 時に trim し、判定は
//   大文字小文字無視です(既存 text フィルターの contains と同じ規則)。

// UI の演算子 ID です(セレクトの value)。
export type TextFilterOperator =
  | 'contains'
  | 'equals'
  | 'startsWith'
  | 'endsWith'
  | 'blank'
  | 'notBlank';

// popover の条件欄 draft です(入力途中の値は文字列のまま保持します)。
export type TextFilterConditionDraft = {
  operator: TextFilterOperator;
  value: string;
};

// 新規オープン時(フィルター未設定)の既定 draft です。既定演算子は最頻の「を含む」です。
export const DEFAULT_TEXT_FILTER_DRAFT: TextFilterConditionDraft = {
  operator: 'contains',
  value: '',
};

// 演算子セレクトの表示順とラベルです。
// 変更(英語対応): ラベルは文言の表のキーにしました(列フィルターが localeText から引く)。
export const TEXT_FILTER_OPERATOR_OPTIONS: ReadonlyArray<{
  value: TextFilterOperator;
  labelKey: FilterOperatorLocaleTextKey;
}> = [
  { value: 'contains', labelKey: 'operatorContains' },
  { value: 'equals', labelKey: 'operatorEquals' },
  { value: 'startsWith', labelKey: 'operatorStartsWith' },
  { value: 'endsWith', labelKey: 'operatorEndsWith' },
  { value: 'blank', labelKey: 'operatorBlank' },
  { value: 'notBlank', labelKey: 'operatorNotBlank' },
];

// 演算子で値入力の有無が決まります(空白系 = 0 / 他 = 1)。
export const textFilterOperandCount = (
  operator: TextFilterOperator,
): 0 | 1 => (operator === 'blank' || operator === 'notBlank' ? 0 : 1);

// draft から ParsedTextFilter を合成します。null = 有効な条件なし(呼び出し側で clear へ)。
//   値は trim し、trim 後空なら条件不成立です(空白系は値なしで成立)。
export const buildParsedTextFilterFromDraft = (
  draft: TextFilterConditionDraft,
): ParsedTextFilter | null => {
  if (draft.operator === 'blank' || draft.operator === 'notBlank') {
    return { mode: draft.operator };
  }
  const value = draft.value.trim();
  if (!value) {
    return null;
  }
  return { mode: draft.operator, value };
};

// parsed を人間可読の表示文字列へ整形します(チップ / 管理パネル / popover サマリーに
//   そのまま出ます)。演算子ラベルとの対応を保つこと。
// 変更(英語対応): 文言を任意で受けます(既定 = 日本語)。
export const formatParsedTextFilter = (
  parsed: ParsedTextFilter,
  texts: FilterLocaleText = DEFAULT_FILTER_LOCALE_TEXT,
): string => {
  switch (parsed.mode) {
    case 'contains':
      return formatLocaleText(texts.conditionContains, { value: parsed.value });
    case 'equals':
      return formatLocaleText(texts.conditionEquals, { value: `"${parsed.value}"` });
    case 'startsWith':
      return formatLocaleText(texts.conditionStartsWith, { value: parsed.value });
    case 'endsWith':
      return formatLocaleText(texts.conditionEndsWith, { value: parsed.value });
    case 'blank':
      return texts.conditionBlank;
    case 'notBlank':
      return texts.conditionNotBlank;
  }
};

// ParsedTextFilter から条件 draft を復元します(popover 再オープン時の seed)。
//   null / undefined(条件なし)は既定 draft です。
export const parsedTextFilterToConditionDraft = (
  parsed: ParsedTextFilter | null | undefined,
): TextFilterConditionDraft => {
  if (!parsed) {
    return DEFAULT_TEXT_FILTER_DRAFT;
  }
  if (parsed.mode === 'blank' || parsed.mode === 'notBlank') {
    return { operator: parsed.mode, value: '' };
  }
  return { operator: parsed.mode, value: parsed.value };
};

// 追加(filter-ext C): 候補連動 ── Set 候補一覧をテキスト条件で絞ります(条件 null は
//   同一参照で素通し)。候補は文字列 value で、'' = 空白項目です(blank 条件でのみ一致)。
//   収集(collector)は全候補 1 回きりで、本関数は表示時の軽量フィルタです。
// 変更(1.17.0 / 2 つの条件): 2 つ目の条件があれば、2 つを合わせた条件で絞ります。
export const filterOptionsByTextCondition = <O extends { value: string }>(
  options: O[],
  condition: ParsedTextFilter | null,
  second?: ColumnFilterSecond<ParsedTextFilter> | undefined,
): O[] => {
  if (!condition) {
    return options;
  }
  const matches = joinConditionPredicates(
    (value: string) => matchesParsedTextFilter(condition, value),
    second ? (value: string) => matchesParsedTextFilter(second.condition, value) : null,
    second?.join ?? 'and',
  )!;
  return options.filter((option) => matches(option.value));
};
