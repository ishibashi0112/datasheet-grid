// 最小の再現: treeData + trackChanges の changedOnly
import { useState } from 'react';
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid';

type Row = { id: string; parent: string | null; name: string; n: number | null };
const q = new URLSearchParams(location.search);
const rowsInit: Row[] = [
  { id: 'A', parent: null, name: 'A 部', n: null },
  { id: 'a1', parent: 'A', name: 'a1 課', n: 1 },
  { id: 'a2', parent: 'A', name: 'a2 課', n: 2 },
  { id: 'B', parent: null, name: 'B 部', n: null },
  { id: 'b1', parent: 'B', name: 'b1 課', n: 3 },
  { id: 'b2', parent: 'B', name: 'b2 課', n: 4 },
];
// 前の版: b1 の数だけ違う
const baseline: Row[] = rowsInit.map((r) => (r.id === 'b1' ? { ...r, n: 30 } : r));
const columns: GridColumn<Row>[] = [
  { key: 'name', title: '名前', width: 160 },
  { key: 'n', title: '数', width: 80, editable: true, editor: { type: 'number' } },
];

export function TreeOnlyRepro() {
  const [rows, setRows] = useState(rowsInit);
  const tree = q.get('tree') !== '0';
  return (
    <SpreadsheetGrid
      rows={rows}
      onRowsChange={setRows}
      columns={columns}
      rowKeyGetter={(row) => row.id}
      height={400}
      treeData={tree ? { getParentKey: (row) => row.parent, column: 'name', defaultOpenDepth: 9 } : undefined}
      trackChanges={{ baseline, changedOnly: true }}
    />
  );
}
