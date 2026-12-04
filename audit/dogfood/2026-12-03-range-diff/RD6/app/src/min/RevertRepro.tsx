// 最小の再現: 差分の表示で、行の数が変わる revertChanges() の後に行の要素が余る
import { useRef, useState } from 'react';
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';

type Row = { id: number; name: string };
const columns: GridColumn<Row>[] = [{ key: 'name', title: '名前', width: 200, editable: true }];
const q = new URLSearchParams(location.search);
const N = Number(q.get('n') ?? 20);
const baseline: Row[] = Array.from({ length: N }, (_, i) => ({ id: i + 1, name: `行 ${i + 1}` }));
let seq = 10000;

export function RevertRepro() {
  const ref = useRef<SpreadsheetGridHandle<Row>>(null);
  // 今の版: 3 行を消し、2 行を足した
  const [rows, setRows] = useState<Row[]>(() => [
    ...baseline.filter((r) => r.id !== 3 && r.id !== 7 && r.id !== 11),
    { id: 9001, name: '足した 1' },
    { id: 9002, name: '足した 2' },
  ]);
  (window as unknown as { __min: unknown }).__min = { ref, rows };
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
        height={Number(q.get("h") ?? 500)}
        trackChanges={{ baseline, showRemoved: q.get('removed') !== '0' }}
        createRow={() => ({ id: ++seq, name: '' })}
        newRow={q.get('newRow') === '1'}
      />
    </div>
  );
}
