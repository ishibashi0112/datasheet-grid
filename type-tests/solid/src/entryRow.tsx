// 1.10.0 で足した入力行(newRow / ハンドルの focusNewRow)と Excel のキー(excelShortcuts)の Solid 版の型。React 版と同じ
//   書き方が通り、間違いが型エラーになることを確かめます。
import { SpreadsheetGrid, createSpreadsheetGrid, excelShortcutsFeature, newRowFeature } from '@ishibashi0112/spreadsheet-grid-solid';
import type {
  GridColumn,
  GridAddedRow,
  GridChanges,
  GridChangesSummary,
  GridExcelShortcutsOptions,
  GridNewRowOptions,
  GridRemovedRow,
  GridTrackChangesOptions,
  SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid-solid';
import { assertType, type Equal } from './expect.js';

type Product = { id: number; name: string; price: number | null };

declare const flag: boolean;
declare const columns: GridColumn<Product>[];

let handle: SpreadsheetGridHandle<Product> | undefined;

export const focus = () => {
  const moved = handle?.focusNewRow();
  assertType<Equal<typeof moved, boolean | undefined>>();
  const committed = handle?.commitNewRow();
  assertType<Equal<typeof committed, boolean | undefined>>();
};

const placeholderByColumn: GridNewRowOptions<Product> = {
  placeholder: (column) => (column.key === 'name' ? '品名' : null),
  onDraftChange: (draft) => {
    assertType<Equal<typeof draft, Product | null>>();
  },
};
const shortcuts: GridExcelShortcutsOptions = { fillDown: false };

export const grid = () => (
  <SpreadsheetGrid<Product>
    ref={(value) => {
      handle = value;
    }}
    rows={[]}
    columns={columns}
    onRowsChange={() => {}}
    rowKeyGetter={(row) => row.id}
    createRow={() => ({ id: 1, name: '', price: null })}
    newRow={flag ? placeholderByColumn : true}
    excelShortcuts={flag ? shortcuts : true}
  />
);

// @ts-expect-error newRow は boolean かオプション
export const badNewRow = () => <SpreadsheetGrid<Product> rows={[]} columns={columns} newRow="yes" />;

const LiteGrid = createSpreadsheetGrid({ features: { newRow: newRowFeature, excelShortcuts: excelShortcutsFeature } });
export const lite = () => (
  <LiteGrid rows={[] as Product[]} columns={columns} rowKeyGetter={(row) => row.id} createRow={() => ({ id: 1, name: '', price: null })} newRow />
);

// 行の追加と削除の追跡(trackChanges={{ rows: true }})。added / removed / 件数は省略可(1.9 までの形の一覧も書ける)。
const trackRows: GridTrackChangesOptions = { rows: flag ? undefined : true };
export const tracked = () => (
  <SpreadsheetGrid<Product>
    rows={[]}
    columns={columns}
    onRowsChange={() => {}}
    rowKeyGetter={(row) => row.id}
    trackChanges={flag ? trackRows : {}}
    onChangesChange={(summary) => {
      assertType<Equal<typeof summary.addedCount, number | undefined>>();
    }}
  />
);
export const readChanges = (changes: GridChanges<Product>) => {
  assertType<Equal<typeof changes.added, GridAddedRow<Product>[] | undefined>>();
  assertType<Equal<typeof changes.removed, GridRemovedRow<Product>[] | undefined>>();
  assertType<Equal<GridRemovedRow<Product>['row'], Product>>();
};
// 1.9 までの形で書いた件数と一覧もそのまま通る。
export const oldSummary: GridChangesSummary = { rowCount: 0, cellCount: 0 };
export const oldChanges: GridChanges<Product> = { rows: [], rowCount: 0, cellCount: 0 };
// @ts-expect-error rows は boolean
export const badTrackRows = () => (<SpreadsheetGrid<Product> rows={[]} columns={columns} trackChanges={{ rows: 'yes' }} />);