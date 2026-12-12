// 1.19.0 で足した複数の範囲(multiRangeSelection・ハンドルの getSelectionRanges / selectRanges・エクスポートの rangeIndex)の
//   Solid 版の型。React 版と同じ書き方が通り、間違いが型エラーになることを確かめます。
import { SpreadsheetGrid, createSpreadsheetGrid, multiRangeSelectionFeature } from '@ishibashi0112/spreadsheet-grid-solid';
import type { GridColumn, GridSelection, SpreadsheetGridHandle, SpreadsheetGridSlotContext } from '@ishibashi0112/spreadsheet-grid-solid';
import { assertType, type Equal } from './expect.js';

type Item = { id: number; name: string; qty: number };

declare const flag: boolean;

let handle: SpreadsheetGridHandle<Item> | undefined;

const columns: GridColumn<Item>[] = [
  { key: 'name', title: '品名', width: 160 },
  { key: 'qty', title: '数量', width: 100 },
];

export const read = () => {
  const ranges = handle?.getSelectionRanges();
  assertType<Equal<typeof ranges, NonNullable<GridSelection>[] | undefined>>();
  handle?.selectRanges(ranges ?? [], { scrollIntoView: flag ? undefined : true });
  handle?.selectRanges([{ type: 'col', startCol: 1, endCol: 1 }, { type: 'row', startRow: 0, endRow: 2 }]);
  // @ts-expect-error null の範囲は渡せない
  handle?.selectRanges([null]);
  return handle?.getExportData({ scope: 'selection', rangeIndex: 0 }).rows.length ?? 0;
};

const bar = (ctx: SpreadsheetGridSlotContext<Item>) => {
  assertType<Equal<typeof ctx.selectionRanges, readonly NonNullable<GridSelection>[] | undefined>>();
  return <span>{ctx.selectionRanges?.length ?? 0}</span>;
};

export const grid = () => (
  <SpreadsheetGrid<Item> rows={[]} columns={columns} multiRangeSelection={flag ? undefined : true} renderBottomBar={bar} ref={(h: SpreadsheetGridHandle<Item>) => (handle = h)} />
);
// @ts-expect-error multiRangeSelection は boolean
export const badProp = () => <SpreadsheetGrid<Item> rows={[]} columns={columns} multiRangeSelection="ctrl" />;

export const LiteGrid = createSpreadsheetGrid({ features: { multiRangeSelection: multiRangeSelectionFeature } });
export const lite = (rows: Item[]) => <LiteGrid rows={rows} columns={columns} multiRangeSelection />;