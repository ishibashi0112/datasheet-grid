// 1.10.0 で足した入力行(newRow / GridNewRowOptions / ハンドルの focusNewRow)と Excel のキー(excelShortcuts /
//   GridExcelShortcutsOptions)の型。正しい書き方が通り、間違いが型エラーになることを確かめます(`exactOptionalPropertyTypes` でも)。
import { useRef } from 'react';
import { SpreadsheetGrid } from '@ishibashi0112/spreadsheet-grid';
import { createSpreadsheetGrid, excelShortcutsFeature, newRowFeature } from '@ishibashi0112/spreadsheet-grid/lite';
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
} from '@ishibashi0112/spreadsheet-grid';
import { assertType, type Equal } from './expect.js';

type Product = { id: number; name: string; price: number | null };

declare const flag: boolean;
declare const columns: GridColumn<Product>[];

export function useEntry() {
  const ref = useRef<SpreadsheetGridHandle<Product>>(null);
  const focus = () => {
    const moved = ref.current?.focusNewRow();
    assertType<Equal<typeof moved, boolean | undefined>>();
    const committed = ref.current?.commitNewRow();
    assertType<Equal<typeof committed, boolean | undefined>>();
  };
  return { ref, focus };
}

const placeholderByColumn: GridNewRowOptions<Product> = {
  placeholder: (column) => {
    assertType<Equal<typeof column, GridColumn<Product>>>();
    return column.key === 'name' ? '品名' : null;
  },
  onDraftChange: (draft) => {
    assertType<Equal<typeof draft, Product | null>>();
  },
};
const shortcuts: GridExcelShortcutsOptions = { fillDown: false, cut: flag ? undefined : true };

export const grid = (
  <SpreadsheetGrid<Product>
    rows={[]}
    columns={columns}
    onRowsChange={() => {}}
    rowKeyGetter={(row) => row.id}
    createRow={() => ({ id: 1, name: '', price: null })}
    newRow={flag ? placeholderByColumn : { placeholder: flag ? undefined : '入力して追加' }}
    excelShortcuts={flag ? shortcuts : true}
  />
);
export const off = <SpreadsheetGrid<Product> rows={[]} columns={columns} newRow={false} excelShortcuts={false} />;

// @ts-expect-error newRow は boolean かオプション
export const badNewRow = <SpreadsheetGrid<Product> rows={[]} columns={columns} newRow="yes" />;
// @ts-expect-error placeholder の関数は文字か null を返す
export const badPlaceholder = <SpreadsheetGrid<Product> rows={[]} columns={columns} newRow={{ placeholder: () => 1 }} />;
// @ts-expect-error キーの名前の書き間違い
export const badShortcut = <SpreadsheetGrid<Product> rows={[]} columns={columns} excelShortcuts={{ fillDwn: false }} />;

// /lite の機能の部品
const LiteGrid = createSpreadsheetGrid({ features: { newRow: newRowFeature, excelShortcuts: excelShortcutsFeature } });
export const lite = (
  <LiteGrid
    rows={[] as Product[]}
    columns={columns}
    onRowsChange={() => {}}
    rowKeyGetter={(row) => row.id}
    createRow={() => ({ id: 1, name: '', price: null })}
    newRow
    excelShortcuts
  />
);
// @ts-expect-error 違うキーへは入れられない
export const badLite = createSpreadsheetGrid({ features: { newRow: excelShortcutsFeature } });

// 行の追加と削除の追跡(trackChanges={{ rows: true }})。added / removed / 件数は省略可(1.9 までの形の一覧も書ける)。
const trackRows: GridTrackChangesOptions = { rows: flag ? undefined : true };
export const tracked = (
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
export const badTrackRows = (<SpreadsheetGrid<Product> rows={[]} columns={columns} trackChanges={{ rows: 'yes' }} />);