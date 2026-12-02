// 1.10.0 で足した入力行(newRow / ハンドルの focusNewRow)と Excel のキー(excelShortcuts)の Solid 版の型。React 版と同じ
//   書き方が通り、間違いが型エラーになることを確かめます。
import { SpreadsheetGrid, createSpreadsheetGrid, excelShortcutsFeature, newRowFeature } from '@ishibashi0112/spreadsheet-grid-solid';
import type {
  GridColumn,
  GridExcelShortcutsOptions,
  GridNewRowOptions,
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
};

const placeholderByColumn: GridNewRowOptions<Product> = {
  placeholder: (column) => (column.key === 'name' ? '品名' : null),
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