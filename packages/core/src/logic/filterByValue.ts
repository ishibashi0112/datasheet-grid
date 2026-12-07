// 追加(1.18.0 / 右クリックの標準の項目): 「この値で絞り込む」の列フィルターの記述子です(React 非依存)。
//   右クリックしたセルの値と同じものだけを残す記述子を、列のフィルターの種類('auto' は決めた種類)で作ります。ほかの列の条件は
//   変えません(呼ぶ側がその列の記述子だけを置き換える)。表せない値(custom の列・数でない数の列・2 つ以上の値の複数選択)は null
//   (項目を押せない形で出す)。
//   - text / date(文字の部分一致の列): `{ kind, value: 値の文字, mode: 'equals' }`。比べるのは値の文字(String(value))で、
//     valueFormatter の文字ではありません(フィルターの「に等しい」が比べるのと同じ)。空は mode: 'blank'。
//   - number: `{ kind: 'number', raw, parsed: { mode: 'comparison', operator: '=', value } }`(raw はフィルター画面と同じ書き方)。
//     空は parsed: { mode: 'blank' }。
//   - numberSet / textSet: 選んだ値 [値の文字]、dateSet: [日付のキー](どれも空は '')。
//   - set: values [値の文字]。select: value(空は表せない)。複数選択の列は値が 1 つのときだけ。
//   - custom: 表せない(filterFn が形を決めるため)。
import type { ColumnFilterUiType, ColumnFilterValue, GridLocaleText } from '../model/gridTypes.unbound';
import { coerceNumberFilterCellValue, isBlankCellValue, toDateSetKey } from './filtering';
import { formatParsedNumberFilter } from './numberFilterCondition';
import type { FilterLocaleText } from './localeTextFilters';

export type FilterByValueResult = {
  descriptor: ColumnFilterValue;
  // 空のセルの「空白で絞り込む」か。
  blank: boolean;
};

// 複数選択の値(配列)は値が 1 つなら その値、0 なら空、2 つ以上は表せない(undefined)。
const readSingleValue = (value: unknown): { value: unknown } | undefined => {
  if (!Array.isArray(value)) {
    return { value };
  }
  if (value.length === 0) {
    return { value: null };
  }
  if (value.length === 1) {
    return { value: value[0] };
  }
  return undefined;
};

export const buildFilterByValueDescriptor = (
  filterType: ColumnFilterUiType,
  cellValue: unknown,
  texts?: FilterLocaleText | GridLocaleText,
): FilterByValueResult | null => {
  if (filterType === 'custom') {
    return null;
  }
  const single = readSingleValue(cellValue);
  if (single === undefined) {
    return null;
  }
  const value = single.value;
  const blank = isBlankCellValue(value);
  switch (filterType) {
    case 'text':
    case 'date':
      return blank
        ? { descriptor: { kind: filterType, value: '', mode: 'blank' }, blank }
        : { descriptor: { kind: filterType, value: String(value), mode: 'equals' }, blank };
    case 'number': {
      if (blank) {
        const parsed = { mode: 'blank' as const };
        return { descriptor: { kind: 'number', raw: formatParsedNumberFilter(parsed, String, texts as FilterLocaleText | undefined), parsed }, blank };
      }
      const numeric = coerceNumberFilterCellValue(value);
      if (!Number.isFinite(numeric)) {
        return null;
      }
      const parsed = { mode: 'comparison' as const, operator: '=' as const, value: numeric };
      return {
        descriptor: { kind: 'number', raw: formatParsedNumberFilter(parsed, String, texts as FilterLocaleText | undefined), parsed },
        blank,
      };
    }
    case 'numberSet':
    case 'textSet':
      return {
        descriptor: { kind: filterType, condition: null, set: { values: [blank ? '' : String(value)] } },
        blank,
      };
    case 'dateSet':
      return {
        descriptor: { kind: 'dateSet', condition: null, set: { values: [blank ? '' : toDateSetKey(value)] } },
        blank,
      };
    case 'set':
      return { descriptor: { kind: 'set', values: [blank ? '' : String(value)] }, blank };
    case 'select':
      return blank ? null : { descriptor: { kind: 'select', value: String(value) }, blank };
    default:
      return null;
  }
};

// 項目の文言に入れるセルの文字(メニューの 1 行に収まるように、幅で 20 を超えたら切って … を足す。全角などの広い文字は 2、
//   ほかは 1 と数える = 全角なら 10 文字、`item-000003` のような半角は 20 文字まで)。改行は空白にします。
export const FILTER_BY_VALUE_LABEL_MAX = 20;
const charWidth = (char: string): number => ((char.codePointAt(0) ?? 0) > 0xff ? 2 : 1);
export const truncateFilterByValueLabel = (text: string, max = FILTER_BY_VALUE_LABEL_MAX): string => {
  const flat = text.replace(/\s+/g, ' ').trim();
  const chars = Array.from(flat);
  let width = 0;
  for (let index = 0; index < chars.length; index += 1) {
    width += charWidth(chars[index] ?? '');
    if (width > max) {
      return `${chars.slice(0, index).join('')}…`;
    }
  }
  return flat;
};