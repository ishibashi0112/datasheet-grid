// 1.7.0 で足した検索できる選択エディタの Solid 版の型。React 版と同じ定義が通り、間違いが型エラーになることを確かめます。
import { SpreadsheetGrid, createSpreadsheetGrid, selectSearchFeature } from '@ishibashi0112/spreadsheet-grid-solid';
import type {
  GridColumn,
  GridSelectEditorOption,
  GridSelectFillRowContext,
  GridSelectLoadOptionsParams,
} from '@ishibashi0112/spreadsheet-grid-solid';
import { assertType, type Equal } from './expect.js';

type Order = { id: number; code: string; name: string; price: number };

declare const flag: boolean;

export const parts: GridSelectEditorOption[] = [
  { value: 'P-1', label: 'ボルト M6', description: 'P-1', searchText: 'ぼると', data: { price: 12 } },
];

const loadOptions = (params: GridSelectLoadOptionsParams<Order>): Promise<GridSelectEditorOption[]> => {
  assertType<Equal<typeof params.row, Order>>();
  assertType<Equal<typeof params.column, GridColumn<Order>>>();
  return Promise.resolve(parts.filter((part) => part.label.includes(params.query)));
};

const fillRow = (option: GridSelectEditorOption, context: GridSelectFillRowContext<Order>): Partial<Order> =>
  context.row.code === option.value ? {} : { name: option.label };

export const columns: GridColumn<Order>[] = [
  { key: 'code', title: '品番', width: 120, editor: { type: 'select', options: parts, search: true, fillRow } },
  {
    key: 'name',
    title: '品名',
    width: 160,
    editor: { type: 'select', options: [], loadOptions, allowFreeText: flag ? undefined : true },
  },
];
// @ts-expect-error fillRow は行の項目(Partial<T>)を返す
export const badFill: GridColumn<Order> = { key: 'code', title: '品番', width: 120, editor: { type: 'select', options: parts, fillRow: () => ({ unknown: 1 }) } };

export const grid = (rows: Order[]) => <SpreadsheetGrid<Order> rows={rows} columns={columns} />;

export const SearchGrid = createSpreadsheetGrid({ features: { selectSearch: selectSearchFeature } });
export const lite = (rows: Order[]) => <SearchGrid rows={rows} columns={columns} />;