// 最小の再現: ガイドどおりの保存(markChangesSaved(changes) → 返った値で rows を差し替え)と、
// 一部の行だけ成功したときの markChangesSaved([成功した行のキー])で、保存を待つ間の編集が消える。
import { StrictMode, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';

type Row = { id: string; name: string; qty: number };
const initial: Row[] = [
  { id: 'a', name: 'ボルト', qty: 1 },
  { id: 'b', name: 'ナット', qty: 2 },
  { id: 'c', name: 'ワッシャー', qty: 3 },
];
let server = new Map(initial.map((r) => [r.id, { ...r }]));
const mode = new URLSearchParams(location.search).get('mode') ?? 'replace'; // replace | keys
// 1 秒待って保存。mode=keys のときは 2 行目以降を失敗させる
async function save(items: { id: string; row: Row; columnKeys: string[] }[]) {
  await new Promise((r) => setTimeout(r, 1000));
  const saved: Row[] = [];
  items.forEach((item, i) => {
    if (mode.startsWith('keys') && i > 0) return;
    const next = { ...server.get(item.id)! } as Record<string, unknown>;
    for (const k of item.columnKeys) next[k] = (item.row as Record<string, unknown>)[k];
    server.set(item.id, next as Row);
    saved.push({ ...(next as Row) });
  });
  return saved;
}
const columns: GridColumn<Row>[] = [
  { key: 'id', title: 'ID', width: 80, editable: false },
  { key: 'name', title: '名前', width: 160 },
  { key: 'qty', title: '数量', width: 100, editor: { type: 'number' } },
];
function App() {
  const [rows, setRows] = useState(initial);
  const ref = useRef<SpreadsheetGridHandle<Row>>(null);
  const onSave = async () => {
    const grid = ref.current!;
    const changes = grid.getChanges();
    const saved = await save(changes.rows.map(({ rowKey, row, columnKeys }) => ({ id: String(rowKey), row, columnKeys })));
    if (mode.startsWith('keys')) grid.markChangesSaved(saved.map((r) => r.id)); // 成功した行だけ
    else grid.markChangesSaved(changes);
    // ガイド: 「先に markChangesSaved(changes) を呼んでから、返った値で rows を差し替えます」
    const byId = new Map(saved.map((r) => [r.id, r]));
    if (mode !== 'keysnoreplace') setRows((prev) => prev.map((r) => byId.get(r.id) ?? r));
  };
  (window as unknown as Record<string, unknown>).__min = { ref, server: () => Object.fromEntries(server), rows: () => rows };
  return (
    <>
      <button id="save" onClick={() => void onSave()}>保存</button>
      <SpreadsheetGrid ref={ref} rows={rows} onRowsChange={setRows} rowKeyGetter={(r) => r.id} columns={columns} trackChanges height={200} />
    </>
  );
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
