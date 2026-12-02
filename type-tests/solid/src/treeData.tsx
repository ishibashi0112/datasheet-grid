// 1.9.0 で足したツリーデータの Solid 版の型。React 版と同じ書き方が通り、間違いが型エラーになることを確かめます。
import { SpreadsheetGrid, createSpreadsheetGrid, treeDataFeature } from '@ishibashi0112/spreadsheet-grid-solid';
import type {
  CellTreeContext,
  CellTreeState,
  GridColumn,
  GridRowKey,
  GridTreeDataOptions,
  SpreadsheetGridHandle,
  TreeRowOpenChangeParams,
} from '@ishibashi0112/spreadsheet-grid-solid';
import { assertType, type Equal } from './expect.js';

type Dept = { id: string; parentId: string | null; name: string; budget: number };

declare const flag: boolean;

const columns: GridColumn<Dept>[] = [
  {
    key: 'name',
    title: '部署',
    width: 220,
    renderCell: (ctx) => {
      assertType<Equal<typeof ctx.tree, CellTreeContext | undefined>>();
      return String(ctx.value);
    },
  },
  {
    key: 'budget',
    title: '予算',
    width: 120,
    aggFunc: 'sum',
    cellClassName: (ctx) => {
      assertType<Equal<typeof ctx.tree, CellTreeState | undefined>>();
      return ctx.tree?.aggregate ? 'is-aggregate' : undefined;
    },
  },
];

export const treeData: GridTreeDataOptions<Dept> = {
  getParentKey: (row) => row.parentId,
  column: 'name',
  defaultOpenDepth: flag ? 1 : undefined,
};
// @ts-expect-error column は必須
export const noColumn: GridTreeDataOptions<Dept> = { getParentKey: (row) => row.parentId };

let handle: SpreadsheetGridHandle<Dept> | undefined;

export const run = () => {
  handle?.setTreeRowOpen('sales', false);
  handle?.expandAllTreeRows();
  handle?.collapseAllTreeRows();
  handle?.revealRow('b1');
  handle?.revealRow('b1', { columnKey: 'budget' });
  // @ts-expect-error 開閉は boolean
  handle?.setTreeRowOpen('sales', 'open');
  const state = handle?.getState();
  if (state) assertType<Equal<typeof state.closedTreeRows, GridRowKey[] | undefined>>();
  handle?.exportCsv({ treeIndent: true });
};

export const grid = (rows: Dept[]) => (
  <SpreadsheetGrid<Dept>
    ref={(h) => {
      handle = h;
    }}
    rows={rows}
    columns={columns}
    onRowsChange={() => {}}
    rowKeyGetter={(row) => row.id}
    treeData={treeData}
    onTreeRowOpenChange={(params) => assertType<Equal<typeof params, TreeRowOpenChangeParams>>()}
  />
);

// @ts-expect-error treeData はオブジェクト
export const badTree = (rows: Dept[]) => <SpreadsheetGrid<Dept> rows={rows} columns={columns} treeData />;

export const TreeGrid = createSpreadsheetGrid({ features: { treeData: treeDataFeature } });
export const lite = (rows: Dept[]) => <TreeGrid rows={rows} columns={columns} rowKeyGetter={(row) => row.id} treeData={treeData} />;