'use client';

// 変更の追跡のデモ: 商品の価格表を直すと、変えたセルの左上に三角・行番号の左上に点・下部バーに件数が出る(trackChanges)。
//   「保存」は getChanges() を擬似サーバーへ送り(700ms 待つ)、届いたら markChangesSaved(送った内容) で印を消す。
//   保存を待つ間に打ち直したセルは未保存のまま残る。「サーバーから在庫を更新」はサーバーの行を
//   applyRows(serverRows, { asSaved: true }) で渡す(届いた値が保存済みの値になり、直している在庫は自分の値のまま)。
//   右クリックでセル / 行 / 選択範囲の変更を取り消せる(params.revertItems)。
import { useRef, useState } from 'react';
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridChanges,
  type GridColumn,
  type SpreadsheetGridHandle,
  type UndoRedoState,
} from '@ishibashi0112/spreadsheet-grid';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { trDeep } from '@/lib/demo-text';
import { useT } from '@/lib/use-lang';
import type { Lang } from '@/lib/i18n';

type Row = { id: number; code: string; name: string; category: string; price: number | null; stock: number | null; active: boolean };

const CATEGORIES = ['ねじ', 'ナット', 'ワッシャー', 'ピン', '工具'].map((value) => ({ value, label: value }));
const NAMES = ['六角ボルト M6', '六角ナット M6', '平ワッシャー M6', '平行ピン 4mm', '六角レンチ 5mm', '小ねじ M4', 'ばね座金 M8', '割りピン 3mm', 'スパナ 10mm', '止めねじ M5', '蝶ナット M8', 'リベット 4mm'];
const CATEGORY_OF = ['ねじ', 'ナット', 'ワッシャー', 'ピン', '工具', 'ねじ', 'ワッシャー', 'ピン', '工具', 'ねじ', 'ナット', 'ピン'];

const initialRows: Row[] = NAMES.map((name, i) => ({
  id: i + 1,
  code: `P-${String(101 + i)}`,
  name,
  category: CATEGORY_OF[i] ?? 'ねじ',
  price: 20 + i * 15,
  stock: 100 + ((i * 37) % 90),
  active: i % 4 !== 3,
}));

const yen = numberFormatter();

const columns: GridColumn<Row>[] = [
  { key: 'code', title: '品番', width: 90, editable: false },
  { key: 'name', title: '品名', width: 170, editable: true },
  { key: 'category', title: '分類', width: 110, editable: true, editor: { type: 'select', options: CATEGORIES } },
  { key: 'price', title: '単価(円)', width: 100, align: 'right', editable: true, editor: { type: 'number', min: 0 }, valueFormatter: yen },
  { key: 'stock', title: '在庫', width: 80, align: 'right', editable: true, editor: { type: 'number', min: 0, integer: true } },
  { key: 'active', title: '販売中', width: 80, editable: true, editor: { type: 'checkbox' } },
  // 計算列(getValue だけ)は追わない。
  { key: 'amount', title: '在庫金額(円)', width: 130, align: 'right', getValue: (row) => (row.price ?? 0) * (row.stock ?? 0), valueFormatter: yen },
];

// 追加(英語版): このデモの言葉の英語。英語のページでは行と列定義を trDeep で英語にする。
const EN_WORDS: Record<string, string> = {
  'ねじ': 'Screws',
  'ナット': 'Nuts',
  'ワッシャー': 'Washers',
  'ピン': 'Pins',
  '工具': 'Tools',
  '六角ボルト M6': 'Hex bolt M6',
  '六角ナット M6': 'Hex nut M6',
  '平ワッシャー M6': 'Flat washer M6',
  '平行ピン 4mm': 'Dowel pin 4mm',
  '六角レンチ 5mm': 'Hex key 5mm',
  '小ねじ M4': 'Machine screw M4',
  'ばね座金 M8': 'Spring washer M8',
  '割りピン 3mm': 'Cotter pin 3mm',
  'スパナ 10mm': 'Spanner 10mm',
  '止めねじ M5': 'Set screw M5',
  '蝶ナット M8': 'Wing nut M8',
  'リベット 4mm': 'Rivet 4mm',
  '品番': 'Code',
  '品名': 'Item',
  '分類': 'Category',
  '単価(円)': 'Unit price (¥)',
  '在庫': 'Stock',
  '販売中': 'On sale',
  '在庫金額(円)': 'Stock value (¥)',
};

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// 送った内容の要約(「P-102 の単価・在庫」)。
const describeSent = (changes: GridChanges<Row>, lang: Lang) => {
  const titles = trDeep(lang, columns, EN_WORDS);
  const titleOf = (key: string) => titles.find((column) => column.key === key)?.title ?? key;
  return lang === 'en'
    ? changes.rows.map(({ row, columnKeys }) => `${row.code} ${columnKeys.map(titleOf).join(' / ')}`).join(', ')
    : changes.rows.map(({ row, columnKeys }) => `${row.code} の${columnKeys.map(titleOf).join('・')}`).join('、');
};

export function ChangeTrackingDemo() {
  const { lang, t } = useT();
  const gridRef = useRef<SpreadsheetGridHandle<Row>>(null);
  const [rows, setRows] = useState<Row[]>(() => trDeep(lang, initialRows, EN_WORDS));
  // 擬似サーバーの行(保存した値と、ほかの人が変えた在庫)。
  const serverRows = useRef<Row[]>(trDeep(lang, initialRows, EN_WORDS));
  const [unsaved, setUnsaved] = useState({ rowCount: 0, cellCount: 0 });
  const [undoState, setUndoState] = useState<UndoRedoState>({ canUndo: false, canRedo: false });
  const [saving, setSaving] = useState(false);
  const [failSave, setFailSave] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const pushLog = (line: string) => setLog((current) => [line, ...current].slice(0, 4));

  const save = async () => {
    const grid = gridRef.current;
    if (!grid || saving) return;
    if (grid.getInvalidCells().length > 0) {
      pushLog(t('入力の検査に通らないセルがあるので送りませんでした', 'Not sent: some cells fail validation'));
      return;
    }
    const changes = grid.getChanges();
    if (changes.rowCount === 0) return;
    setSaving(true);
    pushLog(`${t('送信', 'Sent')}: ${describeSent(changes, lang)}`);
    try {
      await sleep(700);
      if (failSave) throw new Error(t('サーバーが応答しませんでした', 'The server did not respond'));
      const sent = new Map(changes.rows.map((change) => [change.rowKey, change]));
      serverRows.current = serverRows.current.map((row) => {
        const change = sent.get(row.id);
        if (!change) return row;
        const next: Record<string, unknown> = { ...row };
        for (const key of change.columnKeys) next[key] = (change.row as Record<string, unknown>)[key];
        return next as Row;
      });
      // 送った内容だけを保存済みにする(待つ間に打ち直したセルは未保存のまま)。
      grid.markChangesSaved(changes);
      pushLog(lang === 'en' ? `Saved (${changes.rowCount} rows, ${changes.cellCount} cells)` : `保存しました(${changes.rowCount} 行・${changes.cellCount} セル)`);
    } catch (error) {
      pushLog(lang === 'en' ? `Save failed: ${(error as Error).message} (marks stay)` : `保存に失敗しました: ${(error as Error).message}(印はそのまま)`);
    } finally {
      setSaving(false);
    }
  };

  // サーバーから在庫が届いた(ほかの人の入荷)。applyRows(届いた行, { asSaved: true }) で渡す
  //   (在庫を直していない行は届いた値、直している在庫は自分の値のまま = 取り消すと届いた値へ。元に戻すの履歴も残る)。
  const receiveStock = () => {
    const grid = gridRef.current;
    if (!grid) return;
    serverRows.current = serverRows.current.map((row, i) => (i % 3 === 1 ? { ...row, stock: (row.stock ?? 0) + 5 } : row));
    grid.applyRows(serverRows.current, { asSaved: true });
    pushLog(t('サーバーから在庫が届きました(2・5・8・11 行目の在庫 +5。直している在庫は自分の値のまま)', 'Stock arrived from the server (rows 2, 5, 8 and 11 get +5; stock you are editing keeps your value)'));
  };

  return (
    <div className="not-prose flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <button
          type="button"
          className="rounded border px-2 py-1 font-medium disabled:opacity-40"
          disabled={unsaved.rowCount === 0 || saving}
          onClick={() => void save()}
        >
          {saving ? t('保存中…', 'Saving…') : lang === 'en' ? `Save (${unsaved.rowCount} rows)` : `保存(${unsaved.rowCount} 行)`}
        </button>
        <button
          type="button"
          className="rounded border px-2 py-1 disabled:opacity-40"
          disabled={unsaved.rowCount === 0}
          onClick={() => gridRef.current?.revertChanges()}
        >
          {t('すべて取り消す', 'Revert all')}
        </button>
        <button
          type="button"
          className="rounded border px-2 py-1 disabled:opacity-40"
          disabled={!undoState.canUndo}
          onClick={() => gridRef.current?.undo()}
        >
          {t('元に戻す', 'Undo')}
        </button>
        <button type="button" className="rounded border px-2 py-1" onClick={receiveStock}>
          {t('サーバーから在庫を更新', 'Update stock from the server')}
        </button>
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={failSave} onChange={(event) => setFailSave(event.target.checked)} />
          {t('保存を失敗させる', 'Make saving fail')}
        </label>
      </div>
      <SpreadsheetGrid
        ref={gridRef}
        rows={rows}
        columns={trDeep(lang, columns, EN_WORDS)}
        theme="class"
        localeText={lang === 'en' ? localeTextEn : undefined}
        onRowsChange={setRows}
        rowKeyGetter={(row) => row.id}
        trackChanges
        onChangesChange={setUnsaved}
        onUndoRedoStateChange={setUndoState}
        enableContextMenu
        getContextMenuItems={(params) => params.revertItems ?? []}
        height={380}
      />
      <div className="min-h-[5.5rem] rounded-lg border border-fd-border p-3 font-mono text-xs text-fd-muted-foreground">
        {log.length === 0 ? <p className="m-0">{t('(セルを直して「保存」を押すと、送った内容がここに出ます)', '(Edit a cell and press Save; what was sent shows up here)')}</p> : null}
        {log.map((line, index) => (
          <p key={`${index}-${line}`} className="m-0">
            {line}
          </p>
        ))}
      </div>
    </div>
  );
}