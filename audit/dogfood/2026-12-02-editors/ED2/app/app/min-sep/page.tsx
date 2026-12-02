'use client';
// 最小再現: 英語の表で、複数選択のセルの「未保存」のツールチップの区切りが「、」になる
import { useRef, useState } from 'react';
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';

type Row = { id: number; tags: string[]; at: string | null; rev?: string[] };
const TAGS = [
  { value: 'a', label: 'Alpha' },
  { value: 'b', label: 'Beta' },
  { value: 'c', label: 'Gamma' },
];
const columns: GridColumn<Row>[] = [
  { key: 'tags', title: 'Tags', width: 220, editable: true, editor: { type: 'select', multiple: true, options: TAGS } },
  { key: 'at', title: 'At', width: 180, editable: true, editor: { type: 'datetime' } },
  {
    key: 'rev',
    title: 'Reviewers',
    width: 200,
    editable: true,
    editor: {
      type: 'select',
      multiple: true,
      options: [],
      loadOptions: async ({ query, signal }) => {
        await new Promise((r) => setTimeout(r, 600));
        if (signal.aborted) throw new Error('aborted');
        if (query === 'fail') throw new Error('Server down');
        return TAGS.filter((o) => o.label.toLowerCase().includes(query.toLowerCase()));
      },
    },
  },
];
const sep = new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search).get('sep');

export default function Page() {
  const [rows, setRows] = useState<Row[]>([
    { id: 1, tags: ['a', 'b'], at: '2026-12-05T09:30' },
    { id: 2, tags: [], at: null },
  ]);
  const ref = useRef<SpreadsheetGridHandle<Row>>(null);
  (globalThis as { __g?: unknown }).__g = ref;
  (globalThis as { __r?: unknown }).__r = rows;
  return (
    <div style={{ padding: 16, height: 300 }}>
      <SpreadsheetGrid
        ref={ref}
        rows={rows}
        onRowsChange={setRows}
        rowKeyGetter={(r) => r.id}
        columns={columns}
        trackChanges
        localeText={sep ? { ...localeTextEn, multiSelectSeparator: sep } : localeTextEn}
        height="100%"
      />
    </div>
  );
}
