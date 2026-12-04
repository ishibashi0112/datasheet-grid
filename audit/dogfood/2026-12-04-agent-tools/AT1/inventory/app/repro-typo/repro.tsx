'use client';
// 最小の再現: 5 行 × 8 列、原価(cost)は AI に見せない
import { useEffect, useRef, useState } from 'react';
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import { GridAskBar, useGridAgentTools } from '@ishibashi0112/spreadsheet-grid/ai';

type Row = { id: number; name: string; qty: number; status: string; a: string; b: string; c: string; cost: number };
const columns: GridColumn<Row>[] = [
  { key: 'name', title: '品名', width: 120 },
  { key: 'qty', title: '数量', width: 80, editor: { type: 'number', min: 0 } },
  { key: 'status', title: '状態', width: 100, filterType: 'select', editor: { type: 'select', options: [{ value: 'open', label: '未処理' }, { value: 'done', label: '処理済み' }] } },
  { key: 'a', title: '列A', width: 70 },
  { key: 'b', title: '列B', width: 70 },
  { key: 'c', title: '列C', width: 70 },
  { key: 'cost', title: '原価', width: 80 },
];
const initial: Row[] = [
  { id: 1, name: 'りんご', qty: 1, status: 'open', a: '', b: '', c: '', cost: 3831 },
  { id: 2, name: 'みかん', qty: 2, status: 'open', a: '', b: '', c: '', cost: 120 },
  { id: 3, name: 'ぶどう', qty: 3, status: 'open', a: '', b: '', c: '', cost: 999 },
  { id: 4, name: 'もも', qty: 4, status: 'open', a: '', b: '', c: '', cost: 50 },
  { id: 5, name: 'なし', qty: 5, status: 'open', a: '', b: '', c: '', cost: 7 },
];

export function ReproTypo() {
  const gridRef = useRef<SpreadsheetGridHandle<Row>>(null);
  const [rows, setRows] = useState(initial);
  const agentTools = useGridAgentTools({
    grid: gridRef,
    columns,
    // 打ち間違いの再現は { cots: false }(useGridAgentTools は警告しない。GridAskBar は警告する)
    columnHints: { cots: false }, // 打ち間違い
    readRows: { maxRows: 2 },
    editCells: true,
    confirm: ({ summary }) => {
      ((window as unknown as { __summaries?: string[] }).__summaries ??= []).push(summary);
      return true;
    },
  });
  useEffect(() => {
    const w = window as unknown as Record<string, unknown>;
    w.__summaries ??= [];
    w.__agentTools = agentTools;
    w.__grid = gridRef.current;
    w.__rows = () => rows;
  });
  return (
    <>
      <GridAskBar grid={gridRef} columns={columns} columnHints={{ cots: false }} ask={() => null} />
      <SpreadsheetGrid ref={gridRef} columns={columns} rows={rows} onRowsChange={setRows} rowKeyGetter={(r) => r.id} trackChanges height="100%" />
    </>
  );
}
