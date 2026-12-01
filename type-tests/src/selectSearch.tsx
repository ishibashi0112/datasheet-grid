// 1.7.0 で足した検索できる選択エディタ(select の search / allowFreeText / loadOptions / fillRow)の型。正しい書き方が通り、
//   間違いが型エラーになることを確かめます(`exactOptionalPropertyTypes` でも)。
import { SpreadsheetGrid } from '@ishibashi0112/spreadsheet-grid';
import { createSpreadsheetGrid, selectSearchFeature } from '@ishibashi0112/spreadsheet-grid/lite';
import type {
  GridColumn,
  GridSelectEditorOption,
  GridSelectFillRowContext,
  GridSelectLoadOptionsParams,
  GridRowKey,
} from '@ishibashi0112/spreadsheet-grid';
import { assertType, type Equal } from './expect.js';

type Order = { id: number; code: string; name: string; price: number };

declare const flag: boolean;
declare const fetchParts: (query: string, signal: AbortSignal) => Promise<{ code: string; name: string; price: number }[]>;

// 候補の補足・読み・付属の値(どれも省略可で、undefined も渡せる)
export const parts: GridSelectEditorOption[] = [
  { value: 'P-1', label: 'ボルト M6', description: 'P-1', searchText: 'ぼると', data: { price: 12 } },
  { value: 'P-2', label: 'ナット M6', description: undefined, searchText: undefined, data: undefined },
];
// @ts-expect-error description は文字列
export const badDescription: GridSelectEditorOption = { value: 'x', label: 'x', description: 1 };

const loadOptions = async (params: GridSelectLoadOptionsParams<Order>): Promise<GridSelectEditorOption[]> => {
  assertType<Equal<typeof params.query, string>>();
  assertType<Equal<typeof params.row, Order>>();
  assertType<Equal<typeof params.rowKey, GridRowKey>>();
  assertType<Equal<typeof params.signal, AbortSignal>>();
  assertType<Equal<typeof params.column, GridColumn<Order>>>();
  const found = await fetchParts(params.query, params.signal);
  return found.map((part) => ({ value: part.code, label: part.name, description: part.code, data: part }));
};

const fillRow = (option: GridSelectEditorOption, context: GridSelectFillRowContext<Order>): Partial<Order> => {
  assertType<Equal<typeof context.row, Order>>();
  assertType<Equal<typeof context.rowKey, GridRowKey>>();
  const part = option.data as { name: string; price: number } | undefined;
  return part === undefined ? {} : { name: part.name, price: part.price };
};

export const columns: GridColumn<Order>[] = [
  // 候補を打って絞る + 選んだ候補でほかの列も埋める
  { key: 'code', title: '品番', width: 120, editor: { type: 'select', options: parts, search: true, fillRow } },
  // 候補をサーバーから取る(options は今の値の名前を引くためだけ)
  { key: 'name', title: '品名', width: 160, editor: { type: 'select', options: [], loadOptions, allowFreeText: true } },
  // 省略可の項目は undefined も渡せる(exactOptionalPropertyTypes)
  {
    key: 'price',
    title: '単価',
    width: 90,
    editor: {
      type: 'select',
      options: (row) => [{ value: String(row.price), label: String(row.price) }],
      search: flag ? undefined : false,
      allowFreeText: undefined,
      loadOptions: undefined,
      fillRow: undefined,
    },
  },
];

export const badColumns: GridColumn<Order>[] = [
  // @ts-expect-error search は boolean
  { key: 'code', title: '品番', width: 120, editor: { type: 'select', options: parts, search: 'yes' } },
  // @ts-expect-error loadOptions は候補の配列の Promise を返す
  { key: 'code', title: '品番', width: 120, editor: { type: 'select', options: parts, loadOptions: () => parts } },
  // @ts-expect-error fillRow は行の項目(Partial<T>)を返す
  { key: 'code', title: '品番', width: 120, editor: { type: 'select', options: parts, fillRow: () => ({ unknown: 1 }) } },
  // @ts-expect-error search は select エディタだけ
  { key: 'code', title: '品番', width: 120, editor: { type: 'text', search: true } },
];

export const grid = <SpreadsheetGrid<Order> rows={[]} columns={columns} rowKeyGetter={(row) => row.id} />;

// /lite の機能の部品
const LiteGrid = createSpreadsheetGrid({ features: { selectSearch: selectSearchFeature } });
export const lite = <LiteGrid rows={[] as Order[]} columns={columns} />;