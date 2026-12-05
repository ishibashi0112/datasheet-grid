'use client';

// 入力行のデモ: 受注の明細。表の最後の入力行(行番号は ＊)に打つと、行を出たときに末尾へ 1 行足す(newRow)。
//   trackChanges={{ rows: true }} で、足した行(行番号の左に縦の線)と消した行も数える。「保存」は getChanges() の
//   added / rows / removed を擬似サーバーへ送り(600ms 待つ)、markChangesSaved(送った内容) で印を消す。
//   「選んだ行を消す」はグリッドの変更として applyRows で消す(元に戻すで戻せる)。
import { useRef, useState } from 'react';
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridChangesSummary,
  type GridColumn,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { trDeep } from '@/lib/demo-text';
import { useT } from '@/lib/use-lang';

type Row = { id: number; code: string; name: string; qty: number | null; price: number | null };

const initialRows: Row[] = [
  { id: 1, code: 'A-101', name: '六角ボルト M6', qty: 200, price: 12 },
  { id: 2, code: 'A-205', name: '六角ナット M6', qty: 200, price: 6 },
  { id: 3, code: 'B-310', name: '平ワッシャー M6', qty: 400, price: 3 },
  { id: 4, code: 'C-020', name: '六角レンチ 5mm', qty: 5, price: 380 },
];

const yen = numberFormatter();

const columns: GridColumn<Row>[] = [
  { key: 'code', title: '品番', width: 100, editable: true },
  { key: 'name', title: '品名', width: 180, editable: true },
  { key: 'qty', title: '数量', width: 90, align: 'right', editable: true, editor: { type: 'number', min: 0, integer: true } },
  { key: 'price', title: '単価(円)', width: 100, align: 'right', editable: true, editor: { type: 'number', min: 0 }, valueFormatter: yen },
  // 計算列(getValue だけ)は入力行でも読み取り専用。
  { key: 'amount', title: '金額(円)', width: 120, align: 'right', getValue: (row) => (row.qty ?? 0) * (row.price ?? 0), valueFormatter: yen },
];

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// 追加(英語版): このデモの言葉の英語。英語のページでは行と列定義を trDeep で英語にする。
const EN_WORDS: Record<string, string> = {
  '六角ボルト M6': 'Hex bolt M6',
  '六角ナット M6': 'Hex nut M6',
  '平ワッシャー M6': 'Flat washer M6',
  '六角レンチ 5mm': 'Hex key 5mm',
  '品番': 'Code',
  '品名': 'Item',
  '数量': 'Qty',
  '単価(円)': 'Unit price (¥)',
  '金額(円)': 'Amount (¥)',
};

export function NewRowDemo() {
  const { lang, t } = useT();
  const gridRef = useRef<SpreadsheetGridHandle<Row>>(null);
  const [rows, setRows] = useState<Row[]>(() => trDeep(lang, initialRows, EN_WORDS));
  const nextId = useRef(initialRows.length);
  const [summary, setSummary] = useState<GridChangesSummary>({ rowCount: 0, cellCount: 0 });
  const [saving, setSaving] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const pushLog = (line: string) => setLog((current) => [line, ...current].slice(0, 4));
  const pending = summary.cellCount + (summary.addedCount ?? 0) + (summary.removedCount ?? 0);

  const removeSelected = () => {
    const grid = gridRef.current;
    if (!grid) return;
    const keys = new Set(grid.getSelectedRows().map((row) => row.id));
    if (keys.size > 0) grid.applyRows((current) => current.filter((row) => !keys.has(row.id)));
  };

  const save = async () => {
    const grid = gridRef.current;
    if (!grid || saving) return;
    const changes = grid.getChanges();
    const added = changes.added ?? [];
    const removed = changes.removed ?? [];
    if (changes.rowCount === 0 && added.length === 0 && removed.length === 0) return;
    setSaving(true);
    pushLog(
      lang === 'en'
        ? `Sent: added ${added.map(({ row }) => row.code || '(no code)').join(', ') || 'none'} / changed ${changes.rowCount} rows / removed ${
            removed.map(({ row }) => row.code).join(', ') || 'none'
          }`
        : `送信: 追加 ${added.map(({ row }) => row.code || '(品番なし)').join('・') || 'なし'} / 変更 ${changes.rowCount} 行 / 削除 ${
            removed.map(({ row }) => row.code).join('・') || 'なし'
          }`,
    );
    await sleep(600);
    // 送った内容だけを保存済みにする(待つ間に足した行・直したセルは未保存のまま)。
    grid.markChangesSaved(changes);
    pushLog(t('保存しました', 'Saved'));
    setSaving(false);
  };

  return (
    <div className="not-prose flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <button
          type="button"
          className="rounded border px-2 py-1 font-medium disabled:opacity-40"
          disabled={pending === 0 || saving}
          onClick={() => void save()}
        >
          {saving ? t('保存中…', 'Saving…') : t('保存', 'Save')}
        </button>
        <button type="button" className="rounded border px-2 py-1" onClick={removeSelected}>
          {t('選んだ行を消す', 'Delete the selected rows')}
        </button>
        <button
          type="button"
          className="rounded border px-2 py-1 disabled:opacity-40"
          disabled={pending === 0}
          onClick={() => gridRef.current?.revertChanges()}
        >
          {t('すべて取り消す', 'Revert all')}
        </button>
        <button type="button" className="rounded border px-2 py-1" onClick={() => gridRef.current?.focusNewRow()}>
          {t('入力行へ(focusNewRow)', 'Go to the entry row (focusNewRow)')}
        </button>
      </div>
      <SpreadsheetGrid
        ref={gridRef}
        rows={rows}
        columns={trDeep(lang, columns, EN_WORDS)}
        theme="class"
        localeText={lang === 'en' ? localeTextEn : undefined}
        onRowsChange={setRows}
        rowKeyGetter={(row) => row.id}
        createRow={() => {
          nextId.current += 1;
          return { id: nextId.current, code: '', name: '', qty: null, price: null };
        }}
        newRow={{ placeholder: (column) => (column.key === 'code' ? t('品番を入力', 'Enter a code') : null) }}
        trackChanges={{ rows: true }}
        onChangesChange={setSummary}
        height={300}
      />
      <div className="min-h-[5.5rem] rounded-lg border border-fd-border p-3 font-mono text-xs text-fd-muted-foreground">
        {log.length === 0 ? <p className="m-0">{t('(入力行に打って行を足し、「保存」を押すと、送った内容がここに出ます)', '(Type in the entry row to add a row, then press Save; what was sent shows up here)')}</p> : null}
        {log.map((line, index) => (
          <p key={`${index}-${line}`} className="m-0">
            {line}
          </p>
        ))}
      </div>
    </div>
  );
}