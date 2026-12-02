// 1.11.0 で足したエディタの型。正しい書き方が通り、間違いが型エラーになることを確かめます(`exactOptionalPropertyTypes` でも)。
//   行ごとのエディタ(列の editorForRow)。
import { SpreadsheetGrid } from '@ishibashi0112/spreadsheet-grid';
import type { GridColumn, GridColumnEditor } from '@ishibashi0112/spreadsheet-grid';
import { assertType, type Equal } from './expect.js';

type Item = { id: number; kind: 'qty' | 'status' | 'flag' | 'note'; value: unknown };

const EDITORS: Record<Item['kind'], GridColumnEditor<Item> | undefined> = {
  qty: { type: 'number', min: 0 },
  status: { type: 'select', options: [{ value: 'open', label: '受付' }] },
  flag: { type: 'checkbox' },
  note: undefined,
};

export const columns: GridColumn<Item>[] = [
  // 行ごとにエディタを変える(undefined の行は editor)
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
  // editor を書かずに editorForRow だけでもよい・undefined も渡せる
  { key: 'kind', title: '種類', width: 80, editorForRow: () => undefined },
  { key: 'id', title: 'ID', width: 60, editorForRow: undefined },
];

// editor の型は 1.10 と同じ(関数を含まない)ので、editor?.type をそのまま読める
export const types = columns.map((column) => column.editor?.type);
assertType<Equal<(typeof types)[number], GridColumnEditor<Item>['type'] | undefined>>();

export const badColumns: GridColumn<Item>[] = [
  // @ts-expect-error editorForRow はエディタを返す
  { key: 'value', title: '値', width: 120, editorForRow: () => 'number' },
  // @ts-expect-error editor は関数を受けない(行ごとは editorForRow)
  { key: 'value', title: '値', width: 120, editor: () => ({ type: 'number' }) },
];

export const grid = <SpreadsheetGrid<Item> rows={[]} columns={columns} rowKeyGetter={(row) => row.id} />;
