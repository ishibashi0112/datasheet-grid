import { useCallback, useRef, useState } from 'react';
import type { SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import { GlossaryGrid } from './GlossaryGrid';
import { createTerms, type Term } from './data';
import { saveTerms, seedServer, setForceFail } from './fakeServer';

const initialRows = createTerms();
seedServer(initialRows);

const params = new URLSearchParams(location.search);
const theme = params.get('theme') === 'dark' ? 'dark' : 'light';

// テスト用の控え: onRowsChange で届いた変更(セル単位)
type CellDiff = { id: string; key: string; before: unknown; after: unknown };
type RowsChangeEntry = { source: 'main' | 'dialog'; diffs: CellDiff[]; lengthBefore: number; lengthAfter: number };
const rowsChangeLog: RowsChangeEntry[] = [];

function diffRows(prev: Term[], next: Term[]): CellDiff[] {
  const prevById = new Map(prev.map((r) => [r.id, r]));
  const diffs: CellDiff[] = [];
  for (const r of next) {
    const p = prevById.get(r.id);
    if (!p || p === r) continue;
    for (const k of Object.keys(r) as (keyof Term)[]) {
      if (!Object.is(p[k], r[k])) diffs.push({ id: r.id, key: k, before: p[k], after: r[k] });
    }
  }
  return diffs;
}

declare global {
  interface Window {
    __app: {
      rows: () => Term[];
      rowsChangeLog: RowsChangeEntry[];
      main: () => SpreadsheetGridHandle<Term> | null;
      dialog: () => SpreadsheetGridHandle<Term> | null;
    };
  }
}

export function App() {
  const [rows, setRows] = useState<Term[]>(initialRows);
  const rowsHolder = useRef(rows);
  rowsHolder.current = rows;
  const gridRef = useRef<SpreadsheetGridHandle<Term>>(null);
  const dialogGridRef = useRef<SpreadsheetGridHandle<Term>>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [unsavedRows, setUnsavedRows] = useState(0);
  const [dialogUnsaved, setDialogUnsaved] = useState(0);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [failNext, setFailNext] = useState(false);

  window.__app = {
    rows: () => rowsHolder.current,
    rowsChangeLog,
    main: () => gridRef.current,
    dialog: () => dialogGridRef.current,
  };

  const handleRowsChange = useCallback((source: 'main' | 'dialog') => (next: Term[]) => {
    rowsChangeLog.push({
      source,
      diffs: diffRows(rowsHolder.current, next),
      lengthBefore: rowsHolder.current.length,
      lengthAfter: next.length,
    });
    setRows(next);
  }, []);
  const onMainRowsChange = useCallback((next: Term[]) => handleRowsChange('main')(next), [handleRowsChange]);
  const onDialogRowsChange = useCallback((next: Term[]) => handleRowsChange('dialog')(next), [handleRowsChange]);

  const save = async (grid: SpreadsheetGridHandle<Term> | null) => {
    if (!grid) return;
    if (grid.getInvalidCells().length > 0) {
      setMessage('入力に誤りがあるセルがあります。直してから保存してください。');
      return;
    }
    const changes = grid.getChanges();
    if (changes.rowCount === 0) {
      setMessage('保存する変更はありません。');
      return;
    }
    setSaving(true);
    setMessage(`${changes.rowCount} 行を保存しています…`);
    setForceFail(failNext);
    setFailNext(false);
    try {
      await saveTerms(changes.rows.map(({ rowKey, columnKeys, row }) => ({ id: String(rowKey), columnKeys, row })));
      grid.markChangesSaved(changes);
      setMessage(`${changes.rowCount} 行を保存しました。`);
    } catch (e) {
      setMessage(`保存に失敗しました: ${(e as Error).message}。もう一度「保存」を押してください。`);
    } finally {
      setSaving(false);
    }
  };

  const fixNotation = async () => {
    const grid = gridRef.current;
    if (!grid) return;
    grid.openFind({ query: '問合せ', replace: true });
    const { replaced, skipped } = (await grid.replaceAll('問い合わせ')) ?? { replaced: 0, skipped: 0 };
    setMessage(`「問合せ」を「問い合わせ」に統一: ${replaced} 件を置換、${skipped} 件は飛ばしました`);
  };

  return (
    <div className="page">
      <header>
        <h1>社内の用語集</h1>
        <div role="toolbar" aria-label="用語集の操作" className="toolbar">
          <button type="button" onClick={() => gridRef.current?.openFind()}>
            検索
          </button>
          <button type="button" onClick={() => gridRef.current?.openFind({ replace: true })}>
            置換
          </button>
          <button type="button" onClick={() => void fixNotation()}>
            「問合せ」を「問い合わせ」に統一
          </button>
          <button type="button" disabled={saving || unsavedRows === 0} onClick={() => void save(gridRef.current)}>
            保存{unsavedRows > 0 ? `(${unsavedRows} 行)` : ''}
          </button>
          <label className="check">
            <input type="checkbox" checked={failNext} onChange={(e) => setFailNext(e.target.checked)} />
            次の保存を失敗させる
          </label>
          <button type="button" onClick={() => dialogRef.current?.showModal()}>
            ダイアログで開く
          </button>
        </div>
        <p role="status" aria-live="polite" className="status" data-testid="app-status">
          {message}
        </p>
      </header>
      <main>
        <GlossaryGrid
          ref={gridRef}
          ariaLabel="用語集"
          rows={rows}
          onRowsChange={onMainRowsChange}
          onChangesChange={({ rowCount }) => setUnsavedRows(rowCount)}
          height={480}
          theme={theme}
        />
      </main>
      <dialog ref={dialogRef} aria-labelledby="dlg-title" className="dlg">
        <h2 id="dlg-title">用語集を大きく編集</h2>
        <p role="status" aria-live="polite" className="status" data-testid="dlg-status">
          {message}
        </p>
        <GlossaryGrid
          ref={dialogGridRef}
          ariaLabel="用語集(ダイアログ)"
          rows={rows}
          onRowsChange={onDialogRowsChange}
          onChangesChange={({ rowCount }) => setDialogUnsaved(rowCount)}
          height={420}
          theme={theme}
        />
        <div className="dlg-actions">
          <button type="button" disabled={saving || dialogUnsaved === 0} onClick={() => void save(dialogGridRef.current)}>
            保存{dialogUnsaved > 0 ? `(${dialogUnsaved} 行)` : ''}
          </button>
          <button type="button" onClick={() => dialogRef.current?.close()}>
            閉じる
          </button>
        </div>
      </dialog>
      <footer>
        <p>
          <a href="#top">ページの先頭へ</a>
        </p>
      </footer>
    </div>
  );
}
