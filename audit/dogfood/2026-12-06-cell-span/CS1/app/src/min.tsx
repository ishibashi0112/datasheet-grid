// 最小再現: 結合した 2 列 + ふつうの 2 列、30 行
import { StrictMode, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';

type Row = { id: number; dept: string; team: string; name: string; memo: string; budget: number };
const initial: Row[] = Array.from({ length: 30 }, (_, i) => ({
  id: i + 1,
  dept: i < 15 ? '営業部' : '開発部',
  team: (i % 15) < 8 ? '第一' : '第二',
  name: `社員${i + 1}`,
  memo: '',
  budget: i < 15 ? 100 : 200,
}));
const columns0: GridColumn<Row>[] = [
  { key: 'dept', title: '部署', width: 100, editable: true, spanRows: true },
  { key: 'team', title: 'チーム', width: 100, editable: true, spanRows: ({ rowA, rowB }) => rowA.dept === rowB.dept && rowA.team === rowB.team },
  { key: 'name', title: '氏名', width: 120, editable: true },
  { key: 'memo', title: 'メモ', width: 160, editable: true },
  { key: 'budget', title: '部署予算', width: 100, editable: true, spanRows: ({ rowA, rowB }) => rowA.dept === rowB.dept, editor: { type: 'number' } },
];
const w = window as unknown as { __mgrid?: SpreadsheetGridHandle<Row> | null; __log: { ids: number[] }[] };
w.__log = [];

function Min() {
  const [rows, setRows] = useState(initial);
  const [columns, setColumns] = useState(columns0);
  const ref = useRef<SpreadsheetGridHandle<Row>>(null);
  return (
    <SpreadsheetGrid
      ref={(h) => { ref.current = h; w.__mgrid = h; }}
      rows={rows}
      onRowsChange={(next) => { w.__log.push({ ids: next.filter((r, i) => r !== rows[i]).map((r) => r.id) }); setRows(next); }}
      columns={columns}
      onColumnsChange={setColumns}
      rowKeyGetter={(r) => r.id}
      height={600}
      trackChanges
      find={{ replace: true }}
      enableContextMenu
      getContextMenuItems={(params) => [...(params.revertItems ?? [])]}
    />
  );
}
createRoot(document.getElementById('root')!).render(<StrictMode><Min /></StrictMode>);
