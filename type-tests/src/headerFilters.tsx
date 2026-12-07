// 1.17.0 で足した見出しのフィルター欄(headerFilters / headerFilterHeight / 列の headerFilter、/lite の headerFiltersFeature)と
//   1 つの列の 2 つの条件(filterConditions、記述子の second / text・date の mode)の型。
//   正しい書き方が通り、間違いが型エラーになることを確かめます(`exactOptionalPropertyTypes` でも)。
import { useRef } from 'react';
import { SpreadsheetGrid } from '@ishibashi0112/spreadsheet-grid';
import {
  createSpreadsheetGrid,
  filteringFeature,
  headerFiltersFeature,
  standardFeatures,
  type GridFeature,
} from '@ishibashi0112/spreadsheet-grid/lite';
import type {
  ColumnFilterJoin,
  ColumnFilterSecond,
  ColumnFilterValue,
  DateColumnFilterValue,
  GridColumn,
  GridHeaderFiltersOptions,
  NumberSetColumnFilterValue,
  ParsedNumberFilter,
  ParsedTextFilter,
  SpreadsheetGridHandle,
  TextColumnFilterValue,
} from '@ishibashi0112/spreadsheet-grid';
import { assertType, type Equal } from './expect.js';

type Item = { id: number; code: string; name: string; price: number; arrival: string; status: string };

declare const flag: boolean;

assertType<Equal<typeof headerFiltersFeature, GridFeature<'headerFilters'>>>();
assertType<Equal<ColumnFilterJoin, 'and' | 'or'>>();
assertType<Equal<NumberSetColumnFilterValue['second'], ColumnFilterSecond<ParsedNumberFilter> | undefined>>();
assertType<Equal<TextColumnFilterValue['mode'], ParsedTextFilter['mode'] | undefined>>();
assertType<Equal<DateColumnFilterValue['second'], ColumnFilterSecond<ParsedTextFilter> | undefined>>();

export const columns: GridColumn<Item>[] = [
  { key: 'code', title: '品番', width: 120, filterType: 'textSet', headerFilter: { operators: true } },
  { key: 'name', title: '品名', width: 160, filterType: 'text', headerFilter: flag ? undefined : false, filterConditions: 1 },
  { key: 'price', title: '単価', width: 120, filterType: 'numberSet', filterConditions: flag ? undefined : 2 },
  { key: 'arrival', title: '入荷日', width: 140, filterType: 'dateSet', headerFilter: { operators: flag ? undefined : false } },
  { key: 'status', title: '状態', width: 120, filterType: 'select' },
];

// @ts-expect-error headerFilter は false かオブジェクト(true は不可)
export const badHeaderFilter: GridColumn<Item> = { key: 'name', title: '品名', width: 160, headerFilter: true };
// @ts-expect-error filterConditions は 1 か 2
export const badFilterConditions: GridColumn<Item> = { key: 'name', title: '品名', width: 160, filterConditions: 3 };
// @ts-expect-error operators は boolean
export const badOperators: GridHeaderFiltersOptions = { operators: 'yes' };

// 2 つ目の条件のある記述子(applyState / onFiltersChange / serverSide の query と同じ形)
export const price: ColumnFilterValue = {
  kind: 'numberSet',
  condition: { mode: 'comparison', operator: '<', value: 1000 },
  set: null,
  second: { join: 'or', condition: { mode: 'range', min: 5000, max: 9000 } },
};
export const code: ColumnFilterValue = { kind: 'text', value: 'BT-', mode: 'startsWith', second: { join: 'and', condition: { mode: 'notBlank' } } };
export const blank: ColumnFilterValue = { kind: 'date', value: '', mode: 'blank' };
// @ts-expect-error join は 'and' か 'or'
export const badJoin: ColumnFilterValue = { kind: 'number', raw: '', parsed: null, second: { join: 'xor', condition: { mode: 'blank' } } };
// @ts-expect-error numberSet の 2 つ目は数の条件(文字の条件は不可)
export const badSecond: ColumnFilterValue = { kind: 'numberSet', condition: null, set: null, second: { join: 'and', condition: { mode: 'contains', value: 'a' } } };
// @ts-expect-error text の mode に数の条件は無い
export const badMode: ColumnFilterValue = { kind: 'text', value: 'a', mode: 'range' };

export function useHeaderFilters() {
  const ref = useRef<SpreadsheetGridHandle<Item>>(null);
  const apply = () => ref.current?.applyState({ filters: { columnFilters: { price, code } } });
  return { ref, apply };
}

export const grid = (
  <SpreadsheetGrid<Item>
    rows={[]}
    columns={columns}
    headerFilters
    headerFilterHeight={flag ? undefined : 32}
    filterConditions={2}
    onFiltersChange={(filters) => {
      const value = filters.columnFilters['price'];
      if (value?.kind === 'numberSet' && value.second) {
        assertType<Equal<typeof value.second.join, ColumnFilterJoin>>();
      }
    }}
  />
);
export const withOperators = <SpreadsheetGrid<Item> rows={[]} columns={columns} headerFilters={{ operators: true }} filterConditions={flag ? undefined : 1} />;
// @ts-expect-error filterConditions は 1 か 2
export const badGridConditions = <SpreadsheetGrid<Item> rows={[]} columns={columns} filterConditions={0} />;
// @ts-expect-error headerFilters は boolean かオブジェクト
export const badGridHeaderFilters = <SpreadsheetGrid<Item> rows={[]} columns={columns} headerFilters="on" />;

// /lite の機能の部品(filteringFeature も要る)
const LiteGrid = createSpreadsheetGrid({ features: { ...standardFeatures, headerFilters: headerFiltersFeature } });
export const lite = <LiteGrid rows={[] as Item[]} columns={columns} headerFilters />;
const OnlyFilters = createSpreadsheetGrid({ features: { filtering: filteringFeature, headerFilters: headerFiltersFeature } });
export const onlyFilters = <OnlyFilters rows={[] as Item[]} columns={columns} headerFilters filterConditions={2} />;
// @ts-expect-error 違うキーへは入れられない
export const badKey = createSpreadsheetGrid({ features: { filtering: headerFiltersFeature } });