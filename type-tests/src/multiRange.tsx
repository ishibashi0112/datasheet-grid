// 1.19.0 で足した複数の範囲(multiRangeSelection・ハンドルの getSelectionRanges / selectRanges・エクスポートの rangeIndex・
//   slotContext.selectionRanges・右クリックの params.selectionRanges)と、/lite の multiRangeSelectionFeature の型。正しい書き方が
//   通り、間違いが型エラーになることを確かめます(`exactOptionalPropertyTypes` でも)。
import { useRef } from 'react';
import { SpreadsheetGrid } from '@ishibashi0112/spreadsheet-grid';
import { createSpreadsheetGrid, multiRangeSelectionFeature, standardFeatures, type GridFeature } from '@ishibashi0112/spreadsheet-grid/lite';
import type { GridColumn, GridContextMenuParams, GridSelection, SpreadsheetGridHandle, SpreadsheetGridSlotContext } from '@ishibashi0112/spreadsheet-grid';
import { assertType, type Equal } from './expect.js';

type Item = { id: number; name: string; qty: number };

declare const flag: boolean;

assertType<Equal<typeof multiRangeSelectionFeature, GridFeature<'multiRangeSelection'>>>();

const columns: GridColumn<Item>[] = [
  { key: 'name', title: '品名', width: 160 },
  { key: 'qty', title: '数量', width: 100 },
];

export function useMultiRange() {
  const ref = useRef<SpreadsheetGridHandle<Item>>(null);
  const read = () => {
    const ranges = ref.current?.getSelectionRanges();
    assertType<Equal<typeof ranges, NonNullable<GridSelection>[] | undefined>>();
    // 戻りをそのまま渡せる
    ref.current?.selectRanges(ranges ?? []);
    ref.current?.selectRanges(
      [
        { type: 'cell', range: { start: { row: 0, col: 0 }, end: { row: 2, col: 1 } } },
        { type: 'row', startRow: 4, endRow: 5 },
        { type: 'col', startCol: 1, endCol: 1 },
      ],
      { scrollIntoView: flag ? undefined : true },
    );
    const fixed: readonly NonNullable<GridSelection>[] = [{ type: 'col', startCol: 0, endCol: 0 }];
    ref.current?.selectRanges(fixed);
    // @ts-expect-error null の範囲は渡せない
    ref.current?.selectRanges([null]);
    const data = ref.current?.getExportData({ scope: 'selection', rangeIndex: flag ? undefined : 0 });
    return data?.rows.length ?? 0;
  };
  const bar = (ctx: SpreadsheetGridSlotContext<Item>) => {
    assertType<Equal<typeof ctx.selectionRanges, readonly NonNullable<GridSelection>[] | undefined>>();
    return <span>{ctx.selectionRanges?.length ?? 0}</span>;
  };
  const menu = (params: GridContextMenuParams<Item>) => {
    const count = params.selectionRanges?.length ?? 0;
    return count > 1 && params.isTargetSelected ? [{ label: `${count} 範囲`, onSelect: () => undefined }] : [];
  };
  const grid = (
    <SpreadsheetGrid<Item>
      ref={ref}
      rows={[]}
      columns={columns}
      multiRangeSelection={flag ? undefined : true}
      renderBottomBar={bar}
      enableContextMenu
      getContextMenuItems={menu}
    />
  );
  return { grid, read };
}

// @ts-expect-error multiRangeSelection は boolean
export const badProp = <SpreadsheetGrid<Item> rows={[]} columns={columns} multiRangeSelection="ctrl" />;
// @ts-expect-error rangeIndex は数
export const badIndex = (handle: SpreadsheetGridHandle<Item>) => handle.getExportData({ scope: 'selection', rangeIndex: 'last' });

// /lite の機能の部品
const LiteGrid = createSpreadsheetGrid({ features: { ...standardFeatures, multiRangeSelection: multiRangeSelectionFeature } });
export const lite = <LiteGrid rows={[] as Item[]} columns={columns} multiRangeSelection />;
// @ts-expect-error 違うキーへは入れられない
export const badLite = createSpreadsheetGrid({ features: { fillHandle: multiRangeSelectionFeature } });