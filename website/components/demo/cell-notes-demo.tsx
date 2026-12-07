'use client';

// セルのメモのデモ: 画面で書けるメモ(cellNotes / onCellNotesChange / Shift+F2 / 右クリックの「メモを追加」)と、列の定義から
//   決めるメモ(cellNote)(1.18.0)。作業の一覧で、期限の列は期限を過ぎた作業に cellNote の注意書きを出す。進み具合の 2 行目の
//   メモは readOnly(見るだけ)。「見るだけの表」は onCellNotesChange を外す。下に最後の変更とエクスポートの notes を出す。
import { useMemo, useRef, useState } from 'react';
import {
  SpreadsheetGrid,
  type GridCellNote,
  type GridCellNoteChange,
  type GridColumn,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { trDeep } from '@/lib/demo-text';
import { useT } from '@/lib/use-lang';
import type { Lang } from '@/lib/i18n';

type Task = { id: number; task: string; owner: string; due: string; progress: number; done: boolean };

// 期限を過ぎたかを決める基準の日(デモの見え方を日付で変えないよう固定)。
const TODAY = '2026-12-07';

const TASKS: [string, string, string, number, boolean][] = [
  ['見積書の作成', '佐藤', '2026-12-04', 80, false],
  ['仕入れ先への発注', '鈴木', '2026-12-10', 30, false],
  ['検品の手順書', '高橋', '2026-11-28', 100, true],
  ['在庫の棚卸し', '田中', '2026-12-05', 60, false],
  ['請求書の送付', '伊藤', '2026-12-15', 0, false],
  ['出荷の手配', '渡辺', '2026-12-08', 45, false],
  ['月次の報告', '山本', '2026-12-20', 10, false],
];

const EN_WORDS: Record<string, string> = {
  見積書の作成: 'Write the quote',
  仕入れ先への発注: 'Order from suppliers',
  検品の手順書: 'Inspection manual',
  在庫の棚卸し: 'Stocktaking',
  請求書の送付: 'Send invoices',
  出荷の手配: 'Arrange shipping',
  月次の報告: 'Monthly report',
  佐藤: 'Sato',
  鈴木: 'Suzuki',
  高橋: 'Takahashi',
  田中: 'Tanaka',
  伊藤: 'Ito',
  渡辺: 'Watanabe',
  山本: 'Yamamoto',
  作業: 'Task',
  担当: 'Owner',
  期限: 'Due',
  進み具合: 'Progress',
  完了: 'Done',
};

const buildRows = (lang: Lang): Task[] =>
  trDeep(
    lang,
    TASKS.map(([task, owner, due, progress, done], i) => ({ id: i + 1, task, owner, due, progress, done })),
    EN_WORDS,
  );

const buildColumns = (lang: Lang): GridColumn<Task>[] => {
  const columns: GridColumn<Task>[] = [
    { key: 'task', title: '作業', width: 170, editor: { type: 'text' } },
    { key: 'owner', title: '担当', width: 110, editor: { type: 'text' } },
    {
      key: 'due',
      title: '期限',
      width: 130,
      editor: { type: 'date' },
      // 列の定義から決めるメモ(画面では直せない)。
      cellNote: ({ row }) => (row.due < TODAY && !row.done ? (lang === 'en' ? 'Past the due date' : '期限を過ぎています') : undefined),
    },
    {
      key: 'progress',
      title: '進み具合',
      width: 110,
      align: 'right',
      editor: { type: 'number', min: 0, max: 100 },
      valueFormatter: ({ value }) => `${String(value)}%`,
    },
    { key: 'done', title: '完了', width: 80, editor: { type: 'checkbox' } },
  ];
  return trDeep(lang, columns, EN_WORDS);
};

export function CellNotesDemo() {
  const { lang, t } = useT();
  const grid = useRef<SpreadsheetGridHandle<Task>>(null);
  const [rows, setRows] = useState<Task[]>(() => buildRows(lang));
  const columns = useMemo(() => buildColumns(lang), [lang]);
  const [notes, setNotes] = useState<GridCellNote[]>(() => [
    { rowKey: 1, columnKey: 'owner', text: t('12/9 まで不在。代わりは鈴木さん', 'Away until 12/9. Suzuki covers') },
    { rowKey: 2, columnKey: 'progress', text: t('システムが付けたメモ: 先週から進んでいません', 'Added by the system: no progress since last week'), readOnly: true },
  ]);
  const [lastChange, setLastChange] = useState<GridCellNoteChange | null>(null);
  const [viewOnly, setViewOnly] = useState(false);
  const [exported, setExported] = useState<string | null>(null);

  const exportNotes = () => {
    const data = grid.current?.getExportData({ includeNotes: true });
    setExported(JSON.stringify(data?.notes ?? [], null, 1));
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={viewOnly} onChange={(event) => setViewOnly(event.target.checked)} />
          {t('見るだけの表(onCellNotesChange を渡さない)', 'View-only table (no onCellNotesChange)')}
        </label>
        <button type="button" className="rounded-md border px-2 py-1 hover:bg-fd-accent" onClick={exportNotes}>
          {t('エクスポートの notes を見る(includeNotes)', 'Show notes from the export (includeNotes)')}
        </button>
      </div>
      <SpreadsheetGrid
        ref={grid}
        rows={rows}
        onRowsChange={setRows}
        columns={columns}
        localeText={lang === 'en' ? localeTextEn : undefined}
        rowKeyGetter={(row) => row.id}
        height={300}
        theme="class"
        enableContextMenu="standard"
        cellNotes={notes}
        onCellNotesChange={
          viewOnly
            ? undefined
            : (next, change) => {
                setNotes(next);
                setLastChange(change);
              }
        }
      />
      <div className="text-sm text-fd-muted-foreground">
        {lastChange === null ? (
          t(
            '担当のセルを選んで Shift+F2 を押すか、右クリックの「メモを追加」でメモを書けます。',
            'Select an Owner cell and press Shift+F2, or right-click and choose "Add note" to write a note.',
          )
        ) : (
          <>
            <span>{t('最後の変更(onCellNotesChange の change):', 'Last change (change of onCellNotesChange):')}</span>
            <pre className="mt-1 max-h-32 overflow-auto rounded-md border bg-fd-muted p-2 text-xs">{JSON.stringify(lastChange)}</pre>
          </>
        )}
        {exported !== null ? (
          <>
            <span>{t('getExportData({ includeNotes: true }).notes:', 'getExportData({ includeNotes: true }).notes:')}</span>
            <pre className="mt-1 max-h-40 overflow-auto rounded-md border bg-fd-muted p-2 text-xs">{exported}</pre>
          </>
        ) : null}
      </div>
    </div>
  );
}