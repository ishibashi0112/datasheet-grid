import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import { InspectionGrid } from './InspectionGrid';
import { createEmptyInspection, createInspections, type Inspection } from './data';
import { serverSettings } from './fakeServer';

declare global {
  interface Window {
    __rowsChanges: Inspection[][];
    __getGrid: () => SpreadsheetGridHandle<Inspection> | null;
  }
}
window.__rowsChanges = [];

const params = new URLSearchParams(location.search);
const scale = params.get('scale');
const initialCount = Number(params.get('rows') ?? 300);

export default function App() {
  const [rows, setRows] = useState<Inspection[]>(() => createInspections(initialCount));
  const gridRef = useRef<SpreadsheetGridHandle<Inspection>>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [fail, setFail] = useState(false);
  const [empty, setEmpty] = useState(false);
  const [delay, setDelay] = useState(500);
  const [message, setMessage] = useState('');

  const handleRowsChange = (next: Inspection[]) => {
    window.__rowsChanges.push(next);
    setRows(next);
  };

  // 新しい行を足して、その行の「設備」を入力し始める
  const addRow = () => {
    const row = createEmptyInspection();
    flushSync(() => setRows((prev) => [...prev, row]));
    const grid = gridRef.current;
    const viewRowIndex = grid?.getViewRowIndex(row.id) ?? -1;
    const colIndex = grid?.getColIndex('equipmentId') ?? -1;
    if (viewRowIndex >= 0 && colIndex >= 0) {
      const ok = grid?.startEditing(viewRowIndex, colIndex);
      setMessage(ok ? '新しい行の設備を入力中' : '編集を始められませんでした');
    }
  };

  // アクティブセルの行の「設備」を入力し始める
  const editEquipment = () => {
    const grid = gridRef.current;
    if (!grid) return;
    const active = grid.getActiveCell();
    const colIndex = grid.getColIndex('equipmentId');
    const ok = grid.startEditing(active?.row ?? 0, colIndex);
    setMessage(ok ? '設備を入力中' : '編集を始められませんでした');
  };

  window.__getGrid = () => gridRef.current;

  const grid = (
    <InspectionGrid ref={gridRef} ariaLabel="点検記録" rows={rows} onRowsChange={handleRowsChange} />
  );

  return (
    <div className="page">
      <header>
        <h1>設備の点検記録</h1>
        <div className="toolbar">
          <button type="button" onClick={addRow}>
            行を追加
          </button>
          <button type="button" onClick={editEquipment}>
            設備を入力
          </button>
          <button type="button" onClick={() => dialogRef.current?.showModal()}>
            ダイアログで開く
          </button>
          <label>
            <input
              type="checkbox"
              checked={fail}
              onChange={(e) => {
                serverSettings.fail = e.currentTarget.checked;
                setFail(e.currentTarget.checked);
              }}
            />
            部品の取得を失敗させる
          </label>
          <label>
            <input
              type="checkbox"
              checked={empty}
              onChange={(e) => {
                serverSettings.empty = e.currentTarget.checked;
                setEmpty(e.currentTarget.checked);
              }}
            />
            部品の結果を空に
          </label>
          <label>
            遅延
            <select
              value={delay}
              onChange={(e) => {
                const value = Number(e.currentTarget.value);
                serverSettings.delayMs = value;
                setDelay(value);
              }}
            >
              <option value={500}>0.5 秒</option>
              <option value={3000}>3 秒</option>
              <option value={60000}>60 秒</option>
            </select>
          </label>
          <span role="status" className="message">
            {message}
          </span>
        </div>
      </header>
      <main>
        {scale ? (
          <div className="scaled" style={{ transform: `scale(${scale})`, transformOrigin: 'top left' }}>
            {grid}
          </div>
        ) : (
          grid
        )}
      </main>
      <dialog ref={dialogRef} className="grid-dialog" aria-label="点検記録(ダイアログ)">
        <div className="dialog-head">
          <h2>点検記録(ダイアログ)</h2>
          <button type="button" onClick={() => dialogRef.current?.close()}>
            閉じる
          </button>
        </div>
        <InspectionGrid ariaLabel="点検記録(ダイアログ)" rows={rows} onRowsChange={handleRowsChange} height={360} />
      </dialog>
    </div>
  );
}
