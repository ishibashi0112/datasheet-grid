import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import type { GridPageInfo, GridStatePatch, SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import { EmployeeGrid } from './EmployeeGrid';
import { fetchEmployees, saveEmployees, type Employee } from './fakeServer';

declare global {
  interface Window {
    __pg4?: {
      main: React.RefObject<SpreadsheetGridHandle<Employee>>;
      dialog: React.RefObject<SpreadsheetGridHandle<Employee>>;
      pageLog: { grid: string; info: GridPageInfo }[];
      rowsChanges: { grid: string; changedIds: string[] }[];
      rows: () => Employee[];
    };
  }
}

// 今のページを URL のクエリ(?page=3)に覚える(1 から数える)
function readPageFromUrl(): GridStatePatch | undefined {
  const page = Number(new URLSearchParams(location.search).get('page'));
  return Number.isInteger(page) && page >= 1 ? { page: page - 1 } : undefined;
}

function diffIds(prev: Employee[], next: Employee[]): string[] {
  const byId = new Map(prev.map((r) => [r.id, r]));
  return next.filter((r) => byId.get(r.id) !== r).map((r) => r.id);
}

export function App() {
  const gridRef = useRef<SpreadsheetGridHandle<Employee>>(null);
  const dialogGridRef = useRef<SpreadsheetGridHandle<Employee>>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [rows, setRows] = useState<Employee[]>([]);
  const rowsRef = useRef<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [unsaved, setUnsaved] = useState(0);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [query, setQuery] = useState('');
  const [pageText, setPageText] = useState('');
  const [initialState] = useState(readPageFromUrl);
  const [failSave, setFailSave] = useState(false);

  const pageLog = useRef<{ grid: string; info: GridPageInfo }[]>([]);
  const rowsChanges = useRef<{ grid: string; changedIds: string[] }[]>([]);

  useEffect(() => {
    rowsRef.current = rows;
  }, [rows]);

  useEffect(() => {
    window.__pg4 = {
      main: gridRef,
      dialog: dialogGridRef,
      pageLog: pageLog.current,
      rowsChanges: rowsChanges.current,
      rows: () => rowsRef.current,
    };
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchEmployees();
      setRows(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleRowsChange = (grid: string) => (next: Employee[]) => {
    rowsChanges.current.push({ grid, changedIds: diffIds(rowsRef.current, next) });
    setRows(next);
  };

  const handlePageChange = (grid: string) => (info: GridPageInfo) => {
    pageLog.current.push({ grid, info });
    if (grid === 'main') {
      setPageText(`${info.page + 1} / ${info.pageCount} ページ`);
      const url = new URL(location.href);
      url.searchParams.set('page', String(info.page + 1));
      history.replaceState(null, '', url);
    }
  };

  const findEmployee = (event: FormEvent) => {
    event.preventDefault();
    const grid = gridRef.current;
    if (!grid) return;
    const id = query.trim().toUpperCase();
    const index = grid.getViewRowIndex(id);
    if (index < 0) {
      setMessage(`社員番号 ${id} は見つかりませんでした`);
      return;
    }
    grid.selectCell(index, 1, { scrollIntoView: true });
    grid.focus();
    setMessage(`社員番号 ${id} を選びました`);
  };

  const save = async () => {
    const grid = gridRef.current;
    if (!grid) return;
    if (grid.getInvalidCells().length > 0) {
      setMessage('入力に誤りがあるセルがあります');
      return;
    }
    const changes = grid.getChanges();
    if (changes.rowCount === 0) return;
    setSaving(true);
    if (failSave && window.__pg4Server) window.__pg4Server.failNext = true;
    try {
      await saveEmployees(
        changes.rows.map(({ rowKey, columnKeys, row }) => ({ id: String(rowKey), columnKeys, row })),
      );
      grid.markChangesSaved(changes);
      setMessage(`${changes.rowCount} 人の変更を保存しました`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '保存に失敗しました');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="app">
      <header className="app-header">
        <h1>社員名簿</h1>
        <form className="finder" onSubmit={findEmployee}>
          <label>
            社員番号
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="E0123" />
          </label>
          <button type="submit">この社員を探す</button>
        </form>
        <div className="actions">
          <button type="button" onClick={() => void load()} disabled={loading}>
            再読み込み
          </button>
          <button type="button" onClick={() => void save()} disabled={saving || unsaved === 0}>
            {saving ? '保存中…' : `保存(${unsaved} 人)`}
          </button>
          <label className="fail">
            <input type="checkbox" checked={failSave} onChange={(e) => setFailSave(e.target.checked)} />
            保存を失敗させる
          </label>
          <button type="button" onClick={() => dialogRef.current?.showModal()}>
            ダイアログで開く
          </button>
        </div>
      </header>
      <p className="status" role="status">
        {message} <span className="page-text">{pageText}</span>
      </p>
      <div className="grid-wrap">
        <EmployeeGrid
          ref={gridRef}
          ariaLabel="社員名簿"
          rows={rows}
          onRowsChange={handleRowsChange('main')}
          loading={loading}
          pagination={{ pageSize: 20 }}
          onPageChange={handlePageChange('main')}
          initialState={initialState}
          imeDirectInput
          trackChanges
          onChangesChange={({ rowCount }) => setUnsaved(rowCount)}
          enableContextMenu
          height="100%"
        />
      </div>

      <dialog ref={dialogRef} className="employee-dialog" aria-labelledby="dlg-title">
        <div className="dialog-head">
          <h2 id="dlg-title">社員を選ぶ</h2>
          <button type="button" onClick={() => dialogRef.current?.close()}>
            閉じる
          </button>
        </div>
        <EmployeeGrid
          ref={dialogGridRef}
          ariaLabel="社員を選ぶ"
          rows={rows}
          onRowsChange={handleRowsChange('dialog')}
          loading={loading}
          pagination={{ pageSize: 10, pageSizeOptions: [10, 20, 50] }}
          onPageChange={handlePageChange('dialog')}
          height={420}
        />
      </dialog>
    </div>
  );
}
