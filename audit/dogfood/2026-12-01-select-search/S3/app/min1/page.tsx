'use client';
// 最小再現 1: loadOptions の読み込み中に Enter / Tab を押し、すぐ次のセルの文字を打つ
import { useState } from 'react';
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid';
import '@ishibashi0112/spreadsheet-grid/style.css';

type Row = { id: number; person: string | null; personName: string; note: string };
const PEOPLE = ['Kato', 'Mori', 'Sato', 'Suzuki', 'Tanaka', 'Ito', 'Yamada', 'Ogawa'];

const columns: GridColumn<Row>[] = [
  {
    key: 'person',
    title: 'Person',
    width: 160,
    editable: true,
    editor: {
      type: 'select',
      options: [],
      loadOptions: async ({ query, signal }) => {
        await new Promise((resolve, reject) => {
          const t = setTimeout(resolve, 400);
          signal.addEventListener('abort', () => { clearTimeout(t); reject(new DOMException('aborted', 'AbortError')); });
        });
        return PEOPLE.filter((p) => p.toLowerCase().includes(query.toLowerCase())).map((p) => ({ value: p.toLowerCase(), label: p }));
      },
      fillRow: (option) => ({ personName: option.label }),
    },
    valueFormatter: ({ row }) => row?.personName ?? '',
  },
  { key: 'note', title: 'Note', width: 160, editable: true },
];

export default function Min1() {
  const [rows, setRows] = useState<Row[]>(() => Array.from({ length: 10 }, (_, i) => ({ id: i + 1, person: null, personName: '', note: '' })));
  return <SpreadsheetGrid rows={rows} onRowsChange={setRows} columns={columns} rowKeyGetter={(r) => r.id} height={400} />;
}
