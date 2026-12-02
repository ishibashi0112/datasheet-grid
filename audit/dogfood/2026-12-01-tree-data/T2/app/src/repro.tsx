// 最小の再現(1 ファイル)。?follow=row / ?group=1
import { StrictMode, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import '@ishibashi0112/spreadsheet-grid/style.css';

type Row = { id: string; parentId: string | null; name: string; group: string; size: number };
const q = new URLSearchParams(location.search);
const GROUP = q.get('group') === '1';
const FOLLOW = q.get('follow') === 'row' ? 'row' : undefined;
const NOTIFY = q.get('notify') === '1';
const WORKAROUND = q.get('wa');

const PAD = Number(q.get('pad') ?? '0');
const initial: Row[] = [];
for (const g of ['A', 'B', 'C']) {
  initial.push({ id: g, parentId: null, name: `フォルダ${g}`, group: g, size: 0 });
  for (let i = 1; i <= 30; i++) initial.push({ id: `${g}-${i}`, parentId: g, name: `${g} のファイル ${i}`, group: g, size: i });
}
// 後ろに閉じたフォルダを足して行を増やす(PAD 行)
for (let f = 0; f * 100 < PAD; f++) {
  initial.push({ id: `P${f}`, parentId: null, name: `その他${f}`, group: 'P', size: 0 });
  for (let i = 1; i < 100; i++) initial.push({ id: `P${f}-${i}`, parentId: `P${f}`, name: `その他${f} の ${i}`, group: 'P', size: i });
}
const columns: GridColumn<Row>[] = [
  { key: 'name', title: '名前', width: 220 },
  { key: 'group', title: '区分', width: 80, rowGroup: GROUP ? true : undefined },
  { key: 'size', title: 'サイズ', width: 90, aggFunc: 'sum' },
];
const rowKeyGetter = (r: Row) => r.id;

function App() {
  const [rows, setRows] = useState(initial);
  const ref = useRef<SpreadsheetGridHandle<Row>>(null);
  const [log, setLog] = useState('');
  const [active, setActive] = useState('');
  (window as any).__grid = ref;
  return (
    <div style={{ padding: 8 }}>
      <button
        data-testid="reveal"
        onClick={() => {
          const g = ref.current!;
          g.revealRow('A-15');
          setLog(`revealRow 直後の getViewRowIndex('A-15') = ${g.getViewRowIndex('A-15')}`);
        }}
      >
        A-15 を見せる
      </button>
      <span data-testid="log" style={{ marginLeft: 8 }}>{log}</span>
      <span data-testid="active" style={{ marginLeft: 8 }}>{active}</span>
      <div style={{ height: 420, marginTop: 8 }}>
        <SpreadsheetGrid
          ref={ref}
          rows={rows}
          onRowsChange={setRows}
          columns={columns}
          rowKeyGetter={rowKeyGetter}
          treeData={GROUP ? undefined : { getParentKey: (r) => r.parentId, column: 'name', defaultOpenDepth: 0 }}
          activeCellFollows={FOLLOW}
          onTreeRowOpenChange={
            WORKAROUND
              ? ({ rowKey }) => {
                  const g = ref.current!;
                  const run = () => g.selectCell(g.getViewRowIndex(rowKey), g.getColIndex('name'));
                  if (WORKAROUND === 'raf') requestAnimationFrame(run);
                  else run();
                }
              : undefined
          }
          onActiveCellChange={NOTIFY ? (c) => setActive(c ? String(c.rowKey) : '') : undefined}
          height="100%"
        />
      </div>
    </div>
  );
}
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
