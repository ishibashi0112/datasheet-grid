import type {
  ColumnFilterSecond,
  DateFilterPreset,
  ParsedDateFilter,
} from '../model/gridTypes.unbound';
import { joinConditionPredicates } from './columnFilterConditions';
// 追加(filter-ext D): 候補連動(条件でツリー候補を絞る)の単一値判定です。
//   行 predicate(compileParsedDatePredicate)と同一の意味論を共有します。
// 変更(date-input): toDateKey は日付入力スロットの onChange 正規化にも使います。
import { formatDateKey, matchesParsedDateFilter, toDateKey } from './filtering';
// 追加(preset-opt): プリセット構成の正規形とラベル逆引きです(カスタム対応)。
import {
  BUILTIN_DATE_FILTER_PRESET_OPTIONS,
  dateFilterPresetLabel,
  type FilterLocaleTextKeyOfPreset,
  type NormalizedDateFilterPreset,
} from './dateFilterPresets';
import {
  DEFAULT_FILTER_LOCALE_TEXT,
  formatLocaleText,
  type FilterLocaleText,
  type FilterOperatorLocaleTextKey,
} from './localeTextFilters';

// 追加(filter-ext D): dateSet(日付条件 AND 選択)の条件欄 UI 純ロジックです。
//   構造は numberFilterCondition / textFilterCondition と同型ですが、次の 2 点が固有です。
//   - 値入力は <input type="date">(常に 'YYYY-MM-DD' か空文字が入る)。
//   - 相対プリセット(今日 / 今月 / 過去 30 日)のチップを持ち、選択中は演算子・値より優先。
//     プリセットは相対のまま保存され、評価時に解決されます(合意済み仕様)。

// UI の演算子 ID です(セレクトの value)。プリセットは演算子ではなくチップで指定します。
export type DateFilterOperator =
  | 'range'
  | 'onOrAfter'
  | 'onOrBefore'
  | 'equals'
  | 'notEquals'
  | 'blank'
  | 'notBlank';

// popover の条件欄 draft です。preset 非 null のあいだは operator / 値より優先されます
//   (演算子や値を編集するとチップ解除 = preset: null に戻すのは view 側の責務)。
// 変更(preset-opt): カスタムプリセット ID も保持するため string です。
export type DateFilterConditionDraft = {
  operator: DateFilterOperator;
  value1: string;
  value2: string;
  preset: string | null;
};

// 新規オープン時(フィルター未設定)の既定 draft です。既定演算子は「範囲」です。
export const DEFAULT_DATE_FILTER_DRAFT: DateFilterConditionDraft = {
  operator: 'range',
  value1: '',
  value2: '',
  preset: null,
};

// 演算子セレクトの表示順とラベルです。
// 変更(英語対応): ラベルは文言の表のキーにしました(列フィルターが localeText から引く)。
export const DATE_FILTER_OPERATOR_OPTIONS: ReadonlyArray<{
  value: DateFilterOperator;
  labelKey: FilterOperatorLocaleTextKey;
}> = [
  { value: 'range', labelKey: 'operatorBetween' },
  { value: 'onOrAfter', labelKey: 'operatorOnOrAfter' },
  { value: 'onOrBefore', labelKey: 'operatorOnOrBefore' },
  { value: 'equals', labelKey: 'operatorEquals' },
  { value: 'notEquals', labelKey: 'operatorNotEquals' },
  { value: 'blank', labelKey: 'operatorBlank' },
  { value: 'notBlank', labelKey: 'operatorNotBlank' },
];

// 相対プリセットチップの表示順とラベルです。
// 変更(preset-opt): 定義本体は logic/dateFilterPresets.ts へ移設しました(評価側 filtering と
//   共有するため)。既存参照の互換用に同名 export を残します。
export const DATE_FILTER_PRESET_OPTIONS: ReadonlyArray<{
  value: DateFilterPreset;
  labelKey: FilterLocaleTextKeyOfPreset;
}> = BUILTIN_DATE_FILTER_PRESET_OPTIONS;

// 演算子で値入力の個数が決まります(範囲 = 2 / 空白系 = 0 / 他 = 1)。
export const dateFilterOperandCount = (
  operator: DateFilterOperator,
): 0 | 1 | 2 => {
  if (operator === 'blank' || operator === 'notBlank') {
    return 0;
  }
  return operator === 'range' ? 2 : 1;
};

// <input type="date"> の値('YYYY-MM-DD' か空)を検証します。空・不正は null。
const parseDateInputValue = (text: string): string | null => {
  const normalized = text.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(normalized) ? normalized : null;
};

// 追加(date-input): 日付入力スロット(renderFilterDateInput)の onChange 値を draft 用の
//   'YYYY-MM-DD' / ''(未入力)へ正規化します。Date・表記ゆれ文字列('2026/7/1' 等)を
//   受け付け、日付として解釈できない値はクリア扱いにします(不正値を draft に残さない)。
export const normalizeFilterDateInputValue = (
  value: string | Date | null,
): string => {
  if (value === null || value instanceof Date) {
    return value === null ? '' : toDateKey(value) ?? '';
  }
  if (value.trim() === '') {
    return '';
  }
  return toDateKey(value) ?? '';
};

// draft から ParsedDateFilter を合成します。null = 有効な条件なし(呼び出し側で clear へ)。
//   - preset 非 null → 相対のまま { mode: 'preset' } で保存(評価時解決)。
//   - 範囲の片側のみ入力は 以降 / 以前 へ正規化し、逆転入力は from/to を入れ替えます。
export const buildParsedDateFilterFromDraft = (
  draft: DateFilterConditionDraft,
): ParsedDateFilter | null => {
  if (draft.preset !== null) {
    return { mode: 'preset', preset: draft.preset };
  }
  if (draft.operator === 'blank' || draft.operator === 'notBlank') {
    return { mode: draft.operator };
  }
  if (draft.operator === 'range') {
    const first = parseDateInputValue(draft.value1);
    const second = parseDateInputValue(draft.value2);
    if (first !== null && second !== null) {
      return first <= second
        ? { mode: 'range', from: first, to: second }
        : { mode: 'range', from: second, to: first };
    }
    if (first !== null) {
      return { mode: 'onOrAfter', value: first };
    }
    if (second !== null) {
      return { mode: 'onOrBefore', value: second };
    }
    return null;
  }
  const value = parseDateInputValue(draft.value1);
  if (value === null) {
    return null;
  }
  return { mode: draft.operator, value };
};

// parsed を人間可読の表示文字列へ整形します(チップ / 管理パネル / popover サマリー)。
// 変更(preset-opt): カスタムプリセットのラベルを引くため、正規化済み構成を任意で受けます
//   (未指定 = ビルトインのみ。未知 ID は生 ID 表示のフォールバック)。
// 変更(英語対応): 文言を任意で受けます(既定 = 日本語)。
export const formatParsedDateFilter = (
  parsed: ParsedDateFilter,
  presets?: readonly NormalizedDateFilterPreset[],
  texts: FilterLocaleText = DEFAULT_FILTER_LOCALE_TEXT,
): string => {
  switch (parsed.mode) {
    case 'range':
      return formatLocaleText(texts.conditionRange, { min: parsed.from, max: parsed.to });
    case 'onOrAfter':
      return formatLocaleText(texts.conditionOnOrAfter, { value: parsed.value });
    case 'onOrBefore':
      return formatLocaleText(texts.conditionOnOrBefore, { value: parsed.value });
    case 'equals':
      return formatLocaleText(texts.conditionEquals, { value: parsed.value });
    case 'notEquals':
      return formatLocaleText(texts.conditionNotEquals, { value: parsed.value });
    case 'blank':
      return texts.conditionBlank;
    case 'notBlank':
      return texts.conditionNotBlank;
    case 'preset':
      return dateFilterPresetLabel(parsed.preset, presets, texts);
  }
};

// ParsedDateFilter から条件 draft を復元します(popover 再オープン時の seed)。
export const parsedDateFilterToConditionDraft = (
  parsed: ParsedDateFilter | null | undefined,
): DateFilterConditionDraft => {
  if (!parsed) {
    return DEFAULT_DATE_FILTER_DRAFT;
  }
  switch (parsed.mode) {
    case 'preset':
      return { ...DEFAULT_DATE_FILTER_DRAFT, preset: parsed.preset };
    case 'range':
      return {
        operator: 'range',
        value1: parsed.from,
        value2: parsed.to,
        preset: null,
      };
    case 'blank':
    case 'notBlank':
      return { operator: parsed.mode, value1: '', value2: '', preset: null };
    default:
      return {
        operator: parsed.mode,
        value1: parsed.value,
        value2: '',
        preset: null,
      };
  }
};

// 追加(1.3.0 / S8-03): 列フィルターのポップアップが相対の期間(今日 / 今月 …)で候補を絞るときの基準の時刻です。開いた
//   ときの時刻を使い、開いている間に日付が変わったら(controllers/dateRolloverStore の基準日 'YYYY-MM-DD' が開いた日と違う)
//   その日の 0 時にします(表は列フィルターの見張りで翌日へ移るのに、値の木と「一致 N 件」は開いた日のままだった)。
//   基準日が ''(見張っていない)なら開いたときの時刻のままです。
export const resolveComboReferenceDate = (openedAt: Date, dateKey: string): Date => {
  if (dateKey === '' || dateKey === formatDateKey(openedAt)) {
    return openedAt;
  }
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, month - 1, day);
};

// 追加(filter-ext D): 候補連動 ── ツリー候補(正規化済み日付キー)を条件で絞ります
//   (条件 null は同一参照で素通し)。キーは '' = 空白 / 非日付 = 生値で、
//   matchesParsedDateFilter がそのまま意味論を共有します(比較系では非日付・空白は不一致)。
export const filterOptionsByDateCondition = <O extends { value: string }>(
  options: O[],
  condition: ParsedDateFilter | null,
  now: Date,
  // 追加(preset-opt): カスタムプリセット解決用の正規化済み構成です(行 predicate と同じ解決)。
  presets?: readonly NormalizedDateFilterPreset[],
  // 追加(1.17.0 / 2 つの条件): 2 つ目の条件があれば、2 つを合わせた条件で絞ります。
  second?: ColumnFilterSecond<ParsedDateFilter> | undefined,
): O[] => {
  if (!condition) {
    return options;
  }
  const matches = joinConditionPredicates(
    (value: string) => matchesParsedDateFilter(condition, value, now, presets),
    second ? (value: string) => matchesParsedDateFilter(second.condition, value, now, presets) : null,
    second?.join ?? 'and',
  )!;
  return options.filter((option) => matches(option.value));
};