'use client';

// 行ごとのエディタのデモ: 設定値の一覧。「値」の列は 1 列だけで、項目の種類ごとに editorForRow でエディタを変える
//   (数量は 0〜100 の整数・状態は選択・有効はチェックボックス・時刻は時刻の入力欄・メモは文字)。貼り付け・Delete も
//   行のエディタで読む(数量の行に「abc」を貼ると印が付き、有効の行の Delete は false)。
import { useState } from 'react';
import { SpreadsheetGrid, type GridColumn, type GridColumnEditor } from '@ishibashi0112/spreadsheet-grid';
import '@ishibashi0112/spreadsheet-grid/style.css';

type Kind = 'number' | 'status' | 'flag' | 'time' | 'note';
type Row = { id: number; name: string; kind: Kind; value: unknown };

const EDITORS: Record<Kind, GridColumnEditor<Row> | undefined> = {
  number: { type: 'number', min: 0, max: 100, integer: true },
  status: {
    type: 'select',
    options: [
      { value: 'open', label: '受付中' },
      { value: 'paused', label: '一時停止' },
      { value: 'closed', label: '終了' },
    ],
    clipboard: 'label',
  },
  flag: { type: 'checkbox' },
  time: { type: 'time', step: 30 },
  note: undefined,
};
const STATUS_LABELS: Record<string, string> = { open: '受付中', paused: '一時停止', closed: '終了' };

const initialRows: Row[] = [
  { id: 1, name: '1 日の上限件数', kind: 'number', value: 40 },
  { id: 2, name: '受付の状態', kind: 'status', value: 'open' },
  { id: 3, name: 'メールで知らせる', kind: 'flag', value: true },
  { id: 4, name: '締めの時刻', kind: 'time', value: '17:30' },
  { id: 5, name: '担当への伝言', kind: 'note', value: '月末は前日に締める' },
  { id: 6, name: '再試行の回数', kind: 'number', value: 3 },
  { id: 7, name: '休日も受け付ける', kind: 'flag', value: false },
];

const columns: GridColumn<Row>[] = [
  { key: 'name', title: '項目', width: 170, editable: false },
  {
    key: 'value',
    title: '値',
    width: 160,
    editable: true,
    // 行の種類ごとのエディタ(undefined を返した行は editor = 文字)
    editor: { type: 'text' },
    editorForRow: (row) => EDITORS[row.kind],
    valueFormatter: ({ row, value }) => (row?.kind === 'status' ? (STATUS_LABELS[String(value)] ?? String(value ?? '')) : String(value ?? '')),
  },
];

export function EditorForRowDemo() {
  const [rows, setRows] = useState<Row[]>(initialRows);
  return (
    <div className="not-prose flex flex-col gap-2">
      <SpreadsheetGrid rows={rows} columns={columns} theme="class" onRowsChange={setRows} rowKeyGetter={(row) => row.id} height={260} />
      <div className="rounded-lg border border-fd-border p-3 font-mono text-xs text-fd-muted-foreground">
        {rows.map((row) => `${row.name}: ${JSON.stringify(row.value)}`).join(' / ')}
      </div>
    </div>
  );
}