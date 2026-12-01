// 1.9.0 で足したツリーデータ(treeData / onTreeRowOpenChange、ハンドルの setTreeRowOpen / expandAllTreeRows /
//   collapseAllTreeRows / revealRow、状態の closedTreeRows、renderCell の ctx.tree、エクスポートの treeLevels / treeIndent)の
//   型。正しい書き方が通り、間違いが型エラーになることを確かめます(`exactOptionalPropertyTypes` でも)。
import { useRef } from 'react';
import { SpreadsheetGrid } from '@ishibashi0112/spreadsheet-grid';
import { createSpreadsheetGrid, treeDataFeature } from '@ishibashi0112/spreadsheet-grid/lite';
import type {
  CellTreeContext,
  CellTreeState,
  GridColumn,
  GridRowKey,
  GridState,
  GridTreeDataOptions,
  GridTreeRow,
  SpreadsheetGridHandle,
  TreeRowOpenChangeParams,
} from '@ishibashi0112/spreadsheet-grid';
import { assertType, type Equal } from './expect.js';

type Dept = { id: string; parentId: string | null; name: string; budget: number };

declare const flag: boolean;
declare const rows: Dept[];

const columns: GridColumn<Dept>[] = [
  {
    key: 'name',
    title: '部署',
    width: 220,
    renderCell: (ctx) => {
      assertType<Equal<typeof ctx.tree, CellTreeContext | undefined>>();
      if (ctx.tree) {
        assertType<Equal<typeof ctx.tree.level, number>>();
        assertType<Equal<typeof ctx.tree.setOpen, (open: boolean) => void>>();
        assertType<Equal<typeof ctx.tree.aggregate, boolean>>();
        ctx.tree.setOpen(!ctx.tree.open);
      }
      return String(ctx.value);
    },
  },
  {
    key: 'budget',
    title: '予算',
    width: 120,
    aggFunc: 'sum',
    // 点検の後(Q2): cellClassName / cellNote の ctx.tree は setOpen の無い CellTreeState。
    cellClassName: (ctx) => {
      assertType<Equal<typeof ctx.tree, CellTreeState | undefined>>();
      // @ts-expect-error cellClassName の ctx.tree には setOpen が無い
      ctx.tree?.setOpen(true);
      return ctx.tree?.aggregate ? 'is-aggregate' : undefined;
    },
  },
];

// 親のキーは null / undefined も返せる。defaultOpenDepth は数か 'all'(undefined も渡せる)。
export const treeData: GridTreeDataOptions<Dept> = {
  getParentKey: (row) => row.parentId,
  column: 'name',
  defaultOpenDepth: flag ? 1 : undefined,
};
export const allOpen: GridTreeDataOptions<Dept> = { getParentKey: () => undefined, column: 'name', defaultOpenDepth: 'all' };
// @ts-expect-error column は必須
export const noColumn: GridTreeDataOptions<Dept> = { getParentKey: (row) => row.parentId };
// @ts-expect-error defaultOpenDepth は数か 'all'
export const badDepth: GridTreeDataOptions<Dept> = { getParentKey: (row) => row.parentId, column: 'name', defaultOpenDepth: 'none' };
// @ts-expect-error 親のキーは行のキー(GridRowKey)
export const badParent: GridTreeDataOptions<Dept> = { getParentKey: (row) => ({ id: row.parentId }), column: 'name' };

export const onTreeRowOpenChange = (params: TreeRowOpenChangeParams) => {
  assertType<Equal<typeof params, { rowKey: GridRowKey; open: boolean }>>();
};

export function useTree() {
  const ref = useRef<SpreadsheetGridHandle<Dept>>(null);
  const run = () => {
    const grid = ref.current;
    if (!grid) return;
    grid.setTreeRowOpen('sales', false);
    grid.expandAllTreeRows();
    grid.collapseAllTreeRows();
    grid.revealRow(1);
    grid.revealRow('b1', { columnKey: 'budget' });
    grid.revealRow('b1', { columnKey: flag ? undefined : 'name' });
    // @ts-expect-error columnKey は列のキー(文字列)
    grid.revealRow('b1', { columnKey: 1 });
    // @ts-expect-error 開閉は boolean
    grid.setTreeRowOpen('sales', 'open');
    const state = grid.getState();
    assertType<Equal<typeof state.closedTreeRows, GridRowKey[] | undefined>>();
    grid.applyState({ closedTreeRows: ['sales'] });
    grid.applyState({ closedTreeRows: flag ? undefined : [] });
    const data = grid.getExportData();
    assertType<Equal<typeof data.treeLevels, (number | null)[] | undefined>>();
    grid.exportCsv({ treeIndent: true });
    grid.exportCsv({ treeIndent: '- ' });
    grid.exportCsv({ treeIndent: flag ? undefined : false });
    // @ts-expect-error treeIndent は boolean か文字列
    grid.exportCsv({ treeIndent: 2 });
  };
  return { ref, run };
}

export const saved: Pick<GridState, 'closedTreeRows'> = { closedTreeRows: ['a', 1] };

export const tree: GridTreeRow = { level: 0, hasChildren: true, open: true, posInSet: 1, setSize: 2, matched: true };

export const grid = (
  <SpreadsheetGrid<Dept>
    rows={rows}
    columns={columns}
    onRowsChange={() => {}}
    rowKeyGetter={(row) => row.id}
    treeData={flag ? undefined : treeData}
    onTreeRowOpenChange={flag ? undefined : onTreeRowOpenChange}
    initialState={{ closedTreeRows: ['a'] }}
  />
);

// @ts-expect-error treeData はオブジェクト
export const badTree = <SpreadsheetGrid<Dept> rows={rows} columns={columns} treeData />;

// /lite の機能の部品
const LiteGrid = createSpreadsheetGrid({ features: { treeData: treeDataFeature } });
export const lite = <LiteGrid rows={rows} columns={columns} rowKeyGetter={(row) => row.id} treeData={treeData} />;