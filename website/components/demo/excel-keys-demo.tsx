'use client';

// Excel のキーのデモ: 作業の記録。excelShortcuts で 7 つのキーを効かせる(Ctrl+D / Ctrl+R / Ctrl+Enter / Ctrl+; /
//   Shift+Space / Ctrl+Space / Ctrl+X)。切り取り(Ctrl+X)は excelShortcuts を書かなくても効く。
import { useState } from 'react';
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { trDeep } from '@/lib/demo-text';
import { useT } from '@/lib/use-lang';

type Row = { id: number; date: string; owner: string; task: string; hours: number | null; status: string };

const STATUSES = ['未着手', '作業中', '完了'].map((value) => ({ value, label: value }));

const initialRows: Row[] = [
  { id: 1, date: '2026-12-01', owner: '佐藤', task: '見積の作成', hours: 2, status: '完了' },
  { id: 2, date: '', owner: '', task: '図面の確認', hours: null, status: '未着手' },
  { id: 3, date: '', owner: '', task: '部品の発注', hours: null, status: '未着手' },
  { id: 4, date: '', owner: '', task: '検品', hours: null, status: '未着手' },
  { id: 5, date: '2026-12-02', owner: '鈴木', task: '組み立て', hours: 4, status: '作業中' },
  { id: 6, date: '', owner: '', task: '出荷の手配', hours: null, status: '未着手' },
];

const columns: GridColumn<Row>[] = [
  { key: 'date', title: '日付', width: 120, editable: true, editor: { type: 'date' } },
  { key: 'owner', title: '担当', width: 90, editable: true },
  { key: 'task', title: '作業', width: 160, editable: true },
  { key: 'hours', title: '時間', width: 80, align: 'right', editable: true, editor: { type: 'number', min: 0 } },
  { key: 'status', title: '状態', width: 100, editable: true, editor: { type: 'select', options: STATUSES } },
];

// 追加(英語版): このデモの言葉の英語。英語のページでは行と列定義を trDeep で英語にする。
const EN_WORDS: Record<string, string> = {
  '未着手': 'Not started',
  '作業中': 'In progress',
  '完了': 'Done',
  '佐藤': 'Sato',
  '鈴木': 'Suzuki',
  '見積の作成': 'Write the quote',
  '図面の確認': 'Check the drawings',
  '部品の発注': 'Order parts',
  '検品': 'Inspect',
  '組み立て': 'Assemble',
  '出荷の手配': 'Arrange shipping',
  '日付': 'Date',
  '担当': 'Owner',
  '作業': 'Task',
  '時間': 'Hours',
  '状態': 'Status',
};

export function ExcelKeysDemo() {
  const { lang } = useT();
  const [rows, setRows] = useState<Row[]>(() => trDeep(lang, initialRows, EN_WORDS));
  return (
    <SpreadsheetGrid
      rows={rows}
      columns={trDeep(lang, columns, EN_WORDS)}
      localeText={lang === 'en' ? localeTextEn : undefined}
      theme="class"
      onRowsChange={setRows}
      rowKeyGetter={(row) => row.id}
      excelShortcuts
      height={260}
    />
  );
}