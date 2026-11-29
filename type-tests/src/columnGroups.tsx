// 1.6.0 で足した列のグループ(多段の列見出し)の型。正しい書き方が通り、間違いが型エラーになることを確かめます
//   (`exactOptionalPropertyTypes` でも)。
import { useRef } from 'react';
import { SpreadsheetGrid } from '@ishibashi0112/spreadsheet-grid';
import { columnGroupsFeature, createSpreadsheetGrid } from '@ishibashi0112/spreadsheet-grid/lite';
import type {
  ColumnGroupHeaderRenderContext,
  ColumnGroupOpenChangeParams,
  GridColumn,
  GridColumnGroup,
  GridColumnGroupCollapsible,
  GridExportColumnGroup,
  GridExportData,
  GridState,
  SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import { assertType, type Equal } from './expect.js';

type Stock = { id: number; name: string; tokyoApr: number; tokyoMay: number; tokyoTotal: number; osakaApr: number };

declare const flag: boolean;
declare const handle: SpreadsheetGridHandle<Stock>;

export const columns: GridColumn<Stock>[] = [
  { key: 'name', title: '商品名', width: 160, pinned: 'left' },
  { key: 'tokyoApr', title: '4月', width: 80 },
  { key: 'tokyoMay', title: '5月', width: 80 },
  { key: 'tokyoTotal', title: '計', width: 90 },
  { key: 'osakaApr', title: '4月', width: 80 },
];

const keep: GridColumnGroupCollapsible = { keep: ['tokyoTotal'] };

// 入れ子のグループ・開閉(true / keep)・寄せ・class・renderHeader
export const columnGroups: GridColumnGroup[] = [
  {
    key: 'tokyo',
    title: '東京倉庫',
    collapsible: keep,
    headerAlign: 'center',
    className: 'tokyo',
    renderHeader: (ctx) => {
      assertType<Equal<typeof ctx, ColumnGroupHeaderRenderContext>>();
      assertType<Equal<typeof ctx.open, boolean>>();
      assertType<Equal<typeof ctx.collapsible, boolean>>();
      assertType<Equal<typeof ctx.width, number>>();
      return <span>{ctx.group.title}</span>;
    },
    children: [{ key: 'tokyoMonths', title: '月別', children: ['tokyoApr', 'tokyoMay'] }, 'tokyoTotal'],
  },
  { key: 'osaka', title: '大阪倉庫', collapsible: true, children: ['osakaApr'] },
  // 省略可の項目は undefined も渡せる(exactOptionalPropertyTypes)
  {
    key: 'none',
    title: '空',
    collapsible: flag ? undefined : { keep: undefined },
    headerAlign: undefined,
    className: undefined,
    renderHeader: undefined,
    children: [],
  },
];

// @ts-expect-error children は必須
export const badNoChildren: GridColumnGroup = { key: 'a', title: 'A' };
// @ts-expect-error headerAlign は 'left' / 'center' / 'right'
export const badAlign: GridColumnGroup = { key: 'a', title: 'A', headerAlign: 'start', children: [] };
// @ts-expect-error children は列の key(文字列)かグループ
export const badChild: GridColumnGroup = { key: 'a', title: 'A', children: [1] };
// @ts-expect-error keep は列の key の配列
export const badKeep: GridColumnGroup = { key: 'a', title: 'A', collapsible: { keep: 'tokyoTotal' }, children: [] };

export const onOpenChange = (params: ColumnGroupOpenChangeParams): void => {
  assertType<Equal<typeof params.groupKey, string>>();
  assertType<Equal<typeof params.open, boolean>>();
  assertType<Equal<typeof params.closedGroups, string[]>>();
};

export const grid = (
  <SpreadsheetGrid<Stock>
    rows={[]}
    columns={columns}
    rowKeyGetter={(row) => row.id}
    columnGroups={columnGroups}
    columnGroupHeaderHeight={28}
    onColumnGroupOpenChange={onOpenChange}
    initialState={{ closedColumnGroups: ['osaka'] }}
  />
);
export const optional = (
  <SpreadsheetGrid<Stock>
    rows={[]}
    columns={columns}
    columnGroups={flag ? undefined : columnGroups}
    columnGroupHeaderHeight={flag ? undefined : 28}
    onColumnGroupOpenChange={flag ? undefined : onOpenChange}
  />
);
// @ts-expect-error columnGroupHeaderHeight は数
export const badHeight = <SpreadsheetGrid<Stock> rows={[]} columns={columns} columnGroups={columnGroups} columnGroupHeaderHeight="28" />;

// ハンドル・状態・エクスポート
handle.setColumnGroupOpen('tokyo', false);
// @ts-expect-error open は boolean
handle.setColumnGroupOpen('tokyo', 'closed');
const state: GridState = handle.getState();
assertType<Equal<typeof state.closedColumnGroups, string[] | undefined>>();
handle.applyState({ closedColumnGroups: ['tokyo'] });
handle.exportCsv({ includeColumnGroups: true });
const data: GridExportData = handle.getExportData({ includeColumnGroups: flag ? undefined : true });
assertType<Equal<typeof data.columnGroups, GridExportColumnGroup[][] | undefined>>();
export const firstGroup = (group: GridExportColumnGroup): number => group.start + group.span;

// /lite の機能の部品
const LiteGrid = createSpreadsheetGrid({ features: { columnGroups: columnGroupsFeature } });
export function LiteExample() {
  const ref = useRef<SpreadsheetGridHandle<Stock>>(null);
  return <LiteGrid ref={ref} rows={[] as Stock[]} columns={columns} columnGroups={columnGroups} />;
}