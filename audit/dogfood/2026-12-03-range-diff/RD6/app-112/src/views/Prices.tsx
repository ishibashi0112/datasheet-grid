import { useEffect, useRef, useState } from 'react';
import { SpreadsheetGrid, numberFormatter, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import { createPrices, type Price } from '../data';
import { logEvent, rd6, savePrices } from '../fakeServer';

const columns: GridColumn<Price>[] = [
  { key: 'code', title: '品番', width: 100, editable: false },
  { key: 'name', title: '品名', width: 200, editable: true },
  { key: 'maker', title: 'メーカー', width: 120, editable: true },
  { key: 'price', title: '単価', width: 100, align: 'right', editable: true, editor: { type: 'number' }, valueFormatter: numberFormatter() },
  { key: 'stock', title: '在庫', width: 100, align: 'right', editable: true, editor: { type: 'number' } },
];

export function PricesView() {
  const gridRef = useRef<SpreadsheetGridHandle<Price>>(null);
  const [rows, setRows] = useState(() => createPrices(200));
  const [unsaved, setUnsaved] = useState(0);
  const [message, setMessage] = useState('');

  useEffect(() => {
    rd6.handles.prices = gridRef;
  }, []);

  const save = async () => {
    const grid = gridRef.current;
    if (!grid || grid.getInvalidCells().length > 0) return;
    const changes = grid.getChanges();
    logEvent('prices:getChanges', changes);
    if (changes.rowCount === 0) return;
    try {
      await savePrices(changes.rows.map(({ rowKey, columnKeys, row }) => ({ id: rowKey, columnKeys, row })));
      grid.markChangesSaved(changes);
      setMessage('保存しました');
    } catch (e) {
      setMessage(String(e));
    }
  };

  return (
    <>
      <div className="toolbar">
        <button type="button" data-testid="save" disabled={unsaved === 0} onClick={() => void save()}>
          保存
        </button>
        <button type="button" data-testid="save-all" onClick={() => gridRef.current?.markChangesSaved()}>
          すべて保存済みにする
        </button>
        <span className="status" data-testid="summary">未保存 {unsaved} 行</span>
        <span className="status" data-testid="message">{message}</span>
      </div>
      <div className="grid-area">
        <SpreadsheetGrid
          ref={gridRef}
          rows={rows}
          onRowsChange={(next) => {
            logEvent('prices:onRowsChange', { length: next.length });
            setRows(next);
          }}
          columns={columns}
          rowKeyGetter={(row) => row.code}
          height="100%"
          trackChanges
          onChangesChange={(s) => {
            logEvent('prices:onChangesChange', s);
            setUnsaved(s.rowCount);
          }}
        />
      </div>
    </>
  );
}
