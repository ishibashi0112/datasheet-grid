// 1.11.0 で足したエディタの Solid 版の型。React 版と同じ定義が通り、間違いが型エラーになることを確かめます。
//   行ごとのエディタ(列の editorForRow)。
import { SpreadsheetGrid } from '@ishibashi0112/spreadsheet-grid-solid';
import type { GridColumn, GridColumnEditor } from '@ishibashi0112/spreadsheet-grid-solid';
import { assertType, type Equal } from './expect.js';

type Item = { id: number; kind: 'qty' | 'flag' | 'note'; value: unknown };

const EDITORS: Record<Item['kind'], GridColumnEditor<Item> | undefined> = {
  qty: { type: 'number', min: 0 },
  flag: { type: 'checkbox' },
  note: undefined,
};

export const columns: GridColumn<Item>[] = [
  {
    key: 'value',
    title: '値',
    width: 120,
    editor: { type: 'text' },
    editorForRow: (row) => {
      assertType<Equal<typeof row, Item>>();
      return EDITORS[row.kind];
    },
  },
  { key: 'id', title: 'ID', width: 60, editorForRow: undefined },
];
// @ts-expect-error editorForRow はエディタを返す
export const bad: GridColumn<Item> = { key: 'value', title: '値', width: 120, editorForRow: () => 'number' };

export const grid = (rows: Item[]) => <SpreadsheetGrid<Item> rows={rows} columns={columns} />;
