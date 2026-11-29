// 1.6.0 で足した列のグループ(多段の列見出し)の Solid 版の型。React 版と同じ定義が通り、renderHeader が Solid の
//   JSX.Element を返せること、間違いが型エラーになることを確かめます。
import type { JSX } from '@solidjs/web';
import { SpreadsheetGrid, columnGroupsFeature, createSpreadsheetGrid } from '@ishibashi0112/spreadsheet-grid-solid';
import type {
  ColumnGroupOpenChangeParams,
  GridColumn,
  GridColumnGroup,
  GridExportColumnGroup,
  SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid-solid';
import { assertType, type Equal } from './expect.js';

type Stock = { id: number; name: string; tokyoApr: number; tokyoTotal: number };

declare const flag: boolean;
declare const handle: SpreadsheetGridHandle<Stock>;

export const columns: GridColumn<Stock>[] = [
  { key: 'name', title: '商品名', width: 160, pinned: 'left' },
  { key: 'tokyoApr', title: '4月', width: 80 },
  { key: 'tokyoTotal', title: '計', width: 90 },
];

export const columnGroups: GridColumnGroup[] = [
  {
    key: 'tokyo',
    title: '東京倉庫',
    collapsible: { keep: ['tokyoTotal'] },
    headerAlign: flag ? 'right' : undefined,
    renderHeader: (ctx): JSX.Element => {
      assertType<Equal<typeof ctx.open, boolean>>();
      return <span>{ctx.group.title}</span>;
    },
    children: [{ key: 'tokyoMonths', title: '月別', children: ['tokyoApr'] }, 'tokyoTotal'],
  },
];
// @ts-expect-error headerAlign は 'left' / 'center' / 'right'
export const badAlign: GridColumnGroup = { key: 'a', title: 'A', headerAlign: 'start', children: [] };

export const onOpenChange = (params: ColumnGroupOpenChangeParams): void => {
  assertType<Equal<typeof params.closedGroups, string[]>>();
};

export const grid = (rows: Stock[]) => (
  <SpreadsheetGrid<Stock>
    rows={rows}
    columns={columns}
    columnGroups={columnGroups}
    columnGroupHeaderHeight={flag ? undefined : 28}
    onColumnGroupOpenChange={onOpenChange}
    initialState={{ closedColumnGroups: ['tokyo'] }}
  />
);

handle.setColumnGroupOpen('tokyo', true);
assertType<Equal<ReturnType<typeof handle.getState>['closedColumnGroups'], string[] | undefined>>();
assertType<Equal<ReturnType<typeof handle.getExportData>['columnGroups'], GridExportColumnGroup[][] | undefined>>();

export const GroupedGrid = createSpreadsheetGrid({ features: { columnGroups: columnGroupsFeature } });
export const lite = (rows: Stock[]) => <GroupedGrid rows={rows} columns={columns} columnGroups={columnGroups} />;