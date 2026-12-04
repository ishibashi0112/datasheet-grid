// 比べる用: 1.12.0 の書き方(trackChanges={{ rows: true }})で、行の数が変わる revertChanges()
import { useEffect, useRef, useState } from 'react';
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';

type Row = { id: number; name: string };
const columns: GridColumn<Row>[] = [{ key: 'name', title: '名前', width: 200, editable: true }];
const q = new URLSearchParams(location.search);
const N = Number(q.get('n') ?? 20);
const initial: Row[] = Array.from({ length: N }, (_, i) => ({ id: i + 1, name: `行 ${i + 1}` }));
let seq = 10000;

export function RevertRowsRepro() {
  const ref = useRef<SpreadsheetGridHandle<Row>>(null);
  const [rows, setRows] = useState<Row[]>(initial);
  (window as unknown as { __min: unknown }).__min = { ref, rows };
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    // グリッドの変更として 3 行を消し 2 行を足す
    ref.current?.applyRows((prev) => [...prev.filter((r) => r.id !== 3 && r.id !== 7 && r.id !== 11), { id: 9001, name: '足した 1' }, { id: 9002, name: '足した 2' }]);
  }, []);
  return (
    <div style={{ height: 600, padding: 8 }}>
      <button type="button" id="revert" onClick={() => ref.current?.revertChanges()}>
        すべて取り消す
      </button>
      <SpreadsheetGrid
        ref={ref}
        rows={rows}
        onRowsChange={setRows}
        columns={columns}
        rowKeyGetter={(row) => row.id}
        height={Number(q.get('h') ?? 500)}
        trackChanges={{ rows: true }}
        createRow={() => ({ id: ++seq, name: '' })}
        newRow={q.get('newRow') === '1'}
      />
    </div>
  );
}
