// 1.17.0 で足した見出しのフィルター欄(headerFilters / 列の headerFilter、headerFiltersFeature)と 2 つの条件(filterConditions、
//   記述子の second / mode)の Solid 版の型。React 版と同じ書き方が通り、間違いが型エラーになることを確かめます。
import { SpreadsheetGrid, createSpreadsheetGrid, filteringFeature, headerFiltersFeature } from '@ishibashi0112/spreadsheet-grid-solid';
import type {
  ColumnFilterJoin,
  ColumnFilterValue,
  GridColumn,
  GridHeaderFiltersOptions,
  SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid-solid';
import { assertType, type Equal } from './expect.js';

type Item = { id: number; code: string; price: number };

declare const flag: boolean;

let handle: SpreadsheetGridHandle<Item> | undefined;

export const columns: GridColumn<Item>[] = [
  { key: 'code', title: '品番', width: 120, filterType: 'textSet', headerFilter: { operators: true } },
  { key: 'price', title: '単価', width: 120, filterType: 'numberSet', filterConditions: flag ? undefined : 2, headerFilter: false },
];

// @ts-expect-error filterConditions は 1 か 2
export const badFilterConditions: GridColumn<Item> = { key: 'price', title: '単価', width: 120, filterConditions: 3 };
// @ts-expect-error operators は boolean
export const badOperators: GridHeaderFiltersOptions = { operators: 1 };

export const price: ColumnFilterValue = {
  kind: 'numberSet',
  condition: { mode: 'comparison', operator: '<', value: 1000 },
  set: null,
  second: { join: 'or', condition: { mode: 'comparison', operator: '>=', value: 5000 } },
};

export const apply = () => handle?.applyState({ filters: { columnFilters: { price, code: { kind: 'text', value: 'BT', mode: 'startsWith' } } } });

export const grid = () => (
  <SpreadsheetGrid<Item>
    ref={(value) => {
      handle = value;
    }}
    rows={[]}
    columns={columns}
    headerFilters={{ operators: flag ? undefined : true }}
    headerFilterHeight={32}
    filterConditions={2}
    onFiltersChange={(filters) => {
      const value = filters.columnFilters['price'];
      if (value?.kind === 'numberSet' && value.second) {
        assertType<Equal<typeof value.second.join, ColumnFilterJoin>>();
      }
    }}
  />
);

const LiteGrid = createSpreadsheetGrid({ features: { filtering: filteringFeature, headerFilters: headerFiltersFeature } });
export const lite = () => <LiteGrid rows={[] as Item[]} columns={columns} headerFilters />;