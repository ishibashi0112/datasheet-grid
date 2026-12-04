// 最小の再現(1 ファイル)。?min=1&ime=1&replace=1
import { useState } from 'react';
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid';

type Row = { id: number; name: string; kind: string };
const KINDS = [
  { value: 'a', label: '経理' },
  { value: 'b', label: '人事' },
];
const kindLabel = new Map(KINDS.map((k) => [k.value, k.label]));
const columns: GridColumn<Row>[] = [
  { key: 'name', title: '名前', width: 200 },
  {
    key: 'kind',
    title: '分類',
    width: 120,
    editor: { type: 'select', options: KINDS },
    valueFormatter: ({ value }) => kindLabel.get(String(value)) ?? String(value ?? ''),
  },
];
const initial: Row[] = [
  { id: 1, name: '旧社名の支店', kind: 'a' },
  { id: 2, name: '旧社名の本店', kind: 'b' },
  { id: 3, name: '新宿', kind: 'a' },
];

const params = new URLSearchParams(location.search);

export function Min() {
  const [rows, setRows] = useState(initial);
  const findProp = params.get('replace') === '0' ? true : { replace: true };
  return (
    <div style={{ padding: 16 }}>
      <button type="button">前のボタン</button>
      <SpreadsheetGrid
        rows={rows}
        onRowsChange={(next) => {
          (window as unknown as { __minLog: unknown[] }).__minLog.push(next.map((r) => ({ ...r })));
          setRows(next);
        }}
        columns={columns}
        rowKeyGetter={(r) => r.id}
        find={findProp as never}
        imeDirectInput={params.get('ime') === '1'}
        enableUndoRedo
        height={200}
      />
      <button type="button">後のボタン</button>
    </div>
  );
}
(window as unknown as { __minLog: unknown[] }).__minLog = [];
