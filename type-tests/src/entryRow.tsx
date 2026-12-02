// 1.10.0 で足した入力行(newRow / GridNewRowOptions / ハンドルの focusNewRow)と Excel のキー(excelShortcuts /
//   GridExcelShortcutsOptions)の型。正しい書き方が通り、間違いが型エラーになることを確かめます(`exactOptionalPropertyTypes` でも)。
import { useRef } from 'react';
import { SpreadsheetGrid } from '@ishibashi0112/spreadsheet-grid';
import { createSpreadsheetGrid, excelShortcutsFeature, newRowFeature } from '@ishibashi0112/spreadsheet-grid/lite';
import type {
  GridColumn,
  GridExcelShortcutsOptions,
  GridNewRowOptions,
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
  };
  return { ref, focus };
}

const placeholderByColumn: GridNewRowOptions<Product> = {
  placeholder: (column) => {
    assertType<Equal<typeof column, GridColumn<Product>>>();
    return column.key === 'name' ? '品名' : null;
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