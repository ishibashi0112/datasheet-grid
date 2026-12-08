import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@mantine/core/styles.css';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { Button, MantineProvider, Modal } from '@mantine/core';
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid';

type Row = { id: string; name: string; qty: number };
const columns: GridColumn<Row>[] = [
  { key: 'name', title: '名前', width: 160 },
  { key: 'qty', title: '数', width: 100, editor: { type: 'number' } },
];
const initial: Row[] = Array.from({ length: 8 }, (_, i) => ({ id: `r${i + 1}`, name: `部品 ${i + 1}`, qty: i * 10 }));
const params = new URLSearchParams(location.search);
const asyncRows = params.has('async'); // ダイアログを開いてから行を読む
const standard = params.has('standard'); // 1.18 の新しい props

function Inner() {
  const [rows, setRows] = useState<Row[] | null>(asyncRows ? null : initial);
  useEffect(() => {
    if (rows) return;
    const t = setTimeout(() => setRows(initial), 500);
    return () => clearTimeout(t);
  }, [rows]);
  if (!rows) return <p>読み込み中…</p>;
  const extra = standard ? ({ enableContextMenu: 'standard', cellNotes: [], onCellNotesChange: () => {} } as Record<string, unknown>) : {};
  return (
    <SpreadsheetGrid<Row>
      ariaLabel="小さな表"
      rows={rows}
      onRowsChange={setRows}
      columns={columns}
      rowKeyGetter={(r) => r.id}
      enableContextMenu
      getContextMenuItems={() => [{ label: 'コピーする', onSelect: () => {} }]}
      height={260}
      {...extra}
    />
  );
}

function App() {
  const [opened, setOpened] = useState(false);
  return (
    <>
      <Button onClick={() => setOpened(true)}>開く</Button>
      <Modal opened={opened} onClose={() => setOpened(false)} title="ダイアログ">
        <Inner />
      </Modal>
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MantineProvider>
      <App />
    </MantineProvider>
  </StrictMode>,
);
