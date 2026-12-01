// 1.8.0 で足した変更の追跡の Solid 版の型。React 版と同じ書き方が通り、間違いが型エラーになることを確かめます。
import { SpreadsheetGrid, changeTrackingFeature, createSpreadsheetGrid } from '@ishibashi0112/spreadsheet-grid-solid';
import type {
  GridChangedRow,
  GridChanges,
  GridChangesSummary,
  GridColumn,
  SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid-solid';
import { assertType, type Equal } from './expect.js';

type Product = { id: number; name: string; price: number };

declare const flag: boolean;
declare const columns: GridColumn<Product>[];

let handle: SpreadsheetGridHandle<Product> | undefined;

export const save = () => {
  const changes = handle?.getChanges();
  if (!changes) return;
  assertType<Equal<typeof changes, GridChanges<Product>>>();
  const first = changes.rows[0];
  if (first) {
    assertType<Equal<typeof first, GridChangedRow<Product>>>();
    assertType<Equal<typeof first.original, Product>>();
  }
  handle?.markChangesSaved(changes);
  handle?.markChangesSaved(flag ? undefined : [1]);
  handle?.revertChanges();
  // @ts-expect-error 行のキーは配列で渡す
  handle?.revertChanges(1);
};

export const grid = (rows: Product[]) => (
  <SpreadsheetGrid<Product>
    ref={(h) => {
      handle = h;
    }}
    rows={rows}
    columns={columns}
    onRowsChange={() => {}}
    rowKeyGetter={(row) => row.id}
    trackChanges={flag ? undefined : true}
    onChangesChange={(summary) => assertType<Equal<typeof summary, GridChangesSummary>>()}
    enableContextMenu
    getContextMenuItems={(params) => params.revertItems ?? []}
  />
);

// @ts-expect-error trackChanges は boolean
export const badTrack = (rows: Product[]) => <SpreadsheetGrid<Product> rows={rows} columns={columns} trackChanges="on" />;

export const TrackingGrid = createSpreadsheetGrid({ features: { changeTracking: changeTrackingFeature } });
export const lite = (rows: Product[]) => <TrackingGrid rows={rows} columns={columns} rowKeyGetter={(row) => row.id} trackChanges />;