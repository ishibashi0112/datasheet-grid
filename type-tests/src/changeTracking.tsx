// 1.8.0 で足した変更の追跡(trackChanges / onChangesChange、ハンドルの getChanges / markChangesSaved / revertChanges、
//   右クリックの params.revertItems、slotContext.unsavedChanges)の型。正しい書き方が通り、間違いが型エラーになることを
//   確かめます(`exactOptionalPropertyTypes` でも)。
import { useRef } from 'react';
import { SpreadsheetGrid } from '@ishibashi0112/spreadsheet-grid';
import { changeTrackingFeature, createSpreadsheetGrid } from '@ishibashi0112/spreadsheet-grid/lite';
import type {
  GridChangedRow,
  GridChanges,
  GridChangesSummary,
  GridColumn,
  GridContextMenuItem,
  GridRowKey,
  SpreadsheetGridHandle,
  SpreadsheetGridSlotContext,
} from '@ishibashi0112/spreadsheet-grid';
import { assertType, type Equal } from './expect.js';

type Product = { id: number; name: string; price: number };

declare const flag: boolean;
declare const columns: GridColumn<Product>[];
declare const send: (rows: { id: GridRowKey; columnKeys: string[]; row: Product; original: Product }[]) => Promise<void>;

export function useSave() {
  const ref = useRef<SpreadsheetGridHandle<Product>>(null);
  const save = async () => {
    const grid = ref.current;
    if (!grid) return;
    const changes = grid.getChanges();
    assertType<Equal<typeof changes, GridChanges<Product>>>();
    assertType<Equal<typeof changes.rowCount, number>>();
    const first = changes.rows[0];
    if (first) {
      assertType<Equal<typeof first, GridChangedRow<Product>>>();
      assertType<Equal<typeof first.row, Product>>();
      assertType<Equal<typeof first.original, Product>>();
      assertType<Equal<typeof first.columnKeys, string[]>>();
      assertType<Equal<typeof first.rowKey, GridRowKey>>();
    }
    await send(changes.rows.map(({ rowKey, columnKeys, row, original }) => ({ id: rowKey, columnKeys, row, original })));
    // 送った内容 / 行のキー / すべて(undefined も渡せる)
    grid.markChangesSaved(changes);
    grid.markChangesSaved([1, 'a']);
    grid.markChangesSaved();
    grid.markChangesSaved(flag ? undefined : changes);
    grid.revertChanges();
    grid.revertChanges([1]);
    grid.revertChanges(undefined);
    // @ts-expect-error 行のキーの配列か getChanges() の結果
    grid.markChangesSaved({ rows: [] });
    // @ts-expect-error 行のキーは配列で渡す
    grid.revertChanges(1);
  };
  return { ref, save };
}

export const onChangesChange = (summary: GridChangesSummary) => {
  assertType<Equal<typeof summary, { rowCount: number; cellCount: number }>>();
};

export const grid = (
  <SpreadsheetGrid<Product>
    rows={[]}
    columns={columns}
    onRowsChange={() => {}}
    rowKeyGetter={(row) => row.id}
    trackChanges={flag ? undefined : true}
    onChangesChange={flag ? undefined : onChangesChange}
    enableContextMenu
    getContextMenuItems={(params) => {
      assertType<Equal<typeof params.revertItems, GridContextMenuItem[] | undefined>>();
      return [...(params.revertItems ?? []), { kind: 'separator' }];
    }}
    renderBottomBar={(context: SpreadsheetGridSlotContext<Product>) => {
      assertType<Equal<typeof context.unsavedChanges, GridChangesSummary | null | undefined>>();
      return context.unsavedChanges ? `${context.unsavedChanges.rowCount}` : null;
    }}
  />
);

// @ts-expect-error trackChanges は boolean
export const badTrack = <SpreadsheetGrid<Product> rows={[]} columns={columns} trackChanges="on" />;
// @ts-expect-error onChangesChange の引数は件数
export const badNotify = <SpreadsheetGrid<Product> rows={[]} columns={columns} onChangesChange={(changes: GridChanges<Product>) => changes} />;

// /lite の機能の部品
const LiteGrid = createSpreadsheetGrid({ features: { changeTracking: changeTrackingFeature } });
export const lite = <LiteGrid rows={[] as Product[]} columns={columns} rowKeyGetter={(row) => row.id} trackChanges />;