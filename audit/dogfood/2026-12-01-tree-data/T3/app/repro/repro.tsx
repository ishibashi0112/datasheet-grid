'use client';
// Minimal repro page: ?late=1 loads rows after mount; buttons call handle methods.
import { useEffect, useRef, useState } from 'react';
import { createSpreadsheetGrid, treeDataFeature, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid/lite';

const Grid = createSpreadsheetGrid({ features: { treeData: treeDataFeature } });
type Row = { id: string; parentId: string | null; name: string; qty: number | null };
const data: Row[] = [
  { id: 'a', parentId: null, name: 'Phase A', qty: null },
  { id: 'a1', parentId: 'a', name: 'Task A1', qty: 1 },
  { id: 'a2', parentId: 'a', name: 'Task A2', qty: 2 },
  { id: 'b', parentId: null, name: 'Phase B', qty: null },
  { id: 'b1', parentId: 'b', name: 'Task B1', qty: 3 },
];
const columns: GridColumn<Row>[] = [
  { key: 'name', title: 'Name', width: 200 },
  { key: 'qty', title: 'Qty', width: 100, aggFunc: 'sum' },
];

export function Repro({ late }: { late: boolean }) {
  const ref = useRef<SpreadsheetGridHandle<Row>>(null);
  const [rows, setRows] = useState<Row[]>(late ? [] : data);
  const [events, setEvents] = useState<string[]>([]);
  const [states, setStates] = useState(0);
  useEffect(() => {
    if (!late) return;
    const t = setTimeout(() => setRows(data), 500);
    return () => clearTimeout(t);
  }, [late]);
  useEffect(() => { (window as unknown as { __g: unknown }).__g = ref.current; });
  return (
    <div style={{ padding: 16 }}>
      <button data-testid="open-a" onClick={() => ref.current?.setTreeRowOpen('a', true)}>setTreeRowOpen(a, true)</button>
      <button data-testid="close-b" onClick={() => ref.current?.setTreeRowOpen('b', false)}>setTreeRowOpen(b, false)</button>
      <button data-testid="reveal-a1" onClick={() => ref.current?.revealRow('a1')}>revealRow(a1)</button>
      <pre data-testid="events">{events.join('\n')}</pre>
      <pre data-testid="states">{states}</pre>
      <Grid
        ref={ref}
        rows={rows}
        onRowsChange={setRows}
        columns={columns}
        rowKeyGetter={(r) => r.id}
        treeData={{ getParentKey: (r) => r.parentId, column: 'name' }}
        initialState={{ closedTreeRows: ['b'] }}
        onTreeRowOpenChange={({ rowKey, open }) => setEvents((e) => [...e, `${String(rowKey)}:${open}`])}
        onStateChange={() => setStates((n) => n + 1)}
        height={300}
      />
    </div>
  );
}
