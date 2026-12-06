import { useCallback, useEffect, useRef, useState } from 'react';
import {
  SpreadsheetGrid,
  type GridColumn,
  type GridState,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import { itemColumnGroups, itemColumns } from '../columns';
import type { Item } from '../data';
import { fetchItems, saveItems } from '../fakeServer';
import { diffRows, log } from '../log';

const rowKeyGetter = (row: Item) => row.id;
let newId = 0;
const createRow = (): Item => ({
  id: `new-${++newId}`,
  code: `NEW-${String(newId).padStart(3, '0')}`,
  name: '',
  category: 'bolt',
  tags: [],
  qty: null,
  price: null,
  arrival: null,
  receivedAt: null,
  active: true,
  supplier: '',
  memo: '',
});

const target: Item = {
  id: 'target',
  code: '目標',
  name: '今月の目標',
  category: '',
  tags: [],
  qty: 100000,
  price: null,
  arrival: null,
  receivedAt: null,
  active: true,
  supplier: '',
  memo: '',
};

export function MainScene() {
  const gridRef = useRef<SpreadsheetGridHandle<Item>>(null);
  const [rows, setRows] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [columns, setColumns] = useState<GridColumn<Item>[]>(itemColumns);
  const [status, setStatus] = useState('');
  const [savedState, setSavedState] = useState<GridState | null>(null);
  const [output, setOutput] = useState('');
  const rowsRef = useRef<Item[]>([]);

  useEffect(() => {
    let alive = true;
    fetchItems().then((data) => {
      if (!alive) return;
      rowsRef.current = data;
      setRows(data);
      setLoading(false);
      log('loaded', { count: data.length });
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    window.__grid = gridRef.current;
  });

  const onRowsChange = useCallback((next: Item[]) => {
    log('onRowsChange', diffRows(rowsRef.current, next));
    rowsRef.current = next;
    setRows(next);
  }, []);

  const save = async () => {
    const grid = gridRef.current;
    if (!grid) return;
    grid.commitNewRow();
    const changes = grid.getChanges();
    log('save:changes', { rowCount: changes.rowCount, cellCount: changes.cellCount, rows: changes.rows.map((r) => ({ rowKey: r.rowKey, columnKeys: r.columnKeys })) });
    if (changes.rowCount === 0) {
      setStatus('変更はありません');
      return;
    }
    setStatus('保存中…');
    try {
      await saveItems(changes.rows.map((r) => ({ rowKey: r.rowKey, row: r.row, columnKeys: r.columnKeys })));
      grid.markChangesSaved(changes);
      setStatus(`${changes.rowCount} 行を保存しました`);
      log('save:ok');
    } catch (e) {
      setStatus(`保存できませんでした: ${(e as Error).message}`);
      log('save:error', (e as Error).message);
    }
  };

  return (
    <section>
      <h1>部品倉庫の在庫</h1>
      <div className="toolbar">
        <button type="button" id="btn-save" onClick={save}>
          保存
        </button>
        <button
          type="button"
          id="btn-get-state"
          onClick={() => {
            const s = gridRef.current?.getState() ?? null;
            setSavedState(s);
            setOutput(JSON.stringify(s, null, 1));
          }}
        >
          状態を控える
        </button>
        <button type="button" id="btn-apply-state" onClick={() => savedState && gridRef.current?.applyState(savedState)}>
          状態を戻す
        </button>
        <button type="button" id="btn-csv" onClick={() => setOutput(gridRef.current?.exportCsv() ?? '')}>
          CSV
        </button>
        <button type="button" id="btn-csv-page" onClick={() => setOutput(gridRef.current?.exportCsv({ scope: 'page' }) ?? '')}>
          CSV(このページ)
        </button>
        <button
          type="button"
          id="btn-export"
          onClick={() =>
            setOutput(
              JSON.stringify(
                gridRef.current?.getExportData({ scope: 'page', includeTotalRow: false, includePinnedRows: true, includeColumnGroups: true, includeRowKeys: true }),
                null,
                1,
              ),
            )
          }
        >
          書き出しデータ
        </button>
        <span id="status">{status}</span>
      </div>
      <div style={{ height: 860 }}>
        <SpreadsheetGrid<Item>
          ref={gridRef}
          ariaLabel="在庫"
          rows={rows}
          onRowsChange={onRowsChange}
          columns={columns}
          onColumnsChange={(next) => {
            log('onColumnsChange', next.map((c) => `${c.key}${c.visible === false ? '(隠)' : ''}${c.pinned ? `(${c.pinned})` : ''}:${c.width}`));
            setColumns(next);
          }}
          columnGroups={itemColumnGroups}
          rowKeyGetter={rowKeyGetter}
          createRow={createRow}
          newRow={{ placeholder: '品名を入力して追加' }}
          loading={loading}
          height="100%"
          fillHandle
          find={{ replace: true }}
          copyFormat="rich"
          excelShortcuts
          trackChanges={{ rows: true }}
          pinnedTopRows={[target]}
          totalRow
          pagination={{ pageSize: 50 }}
          enableRowSelection
          detailRow={{
            height: 120,
            isExpandable: (row) => row.memo !== '',
            render: ({ row, collapse }) => (
              <div className="detail-card">
                <strong>{row.name}</strong> のメモ: {row.memo}{' '}
                <button type="button" onClick={collapse}>
                  閉じる
                </button>
              </div>
            ),
          }}
          onStateChange={(s) => log('onStateChange', s)}
          onActiveCellChange={(cell) => log('onActiveCellChange', cell ? { rowIndex: cell.rowIndex, colIndex: cell.colIndex, rowKey: cell.rowKey, columnKey: cell.columnKey } : null)}
          onCellClick={(p) => log('onCellClick', { rowIndex: p.rowIndex, columnKey: p.columnKey, rowKey: p.rowKey })}
          onChangesChange={(s) => log('onChangesChange', s)}
          onPageChange={(info) => log('onPageChange', info)}
          onFindChange={(p) => log('onFindChange', p)}
          onRowSelectionChange={(m) => log('onRowSelectionChange', m)}
          onUndoRedoStateChange={(s) => log('onUndoRedoStateChange', s)}
          onPasteSkipped={(p) => log('onPasteSkipped', p.cells.map((c) => ({ rowKey: c.rowKey, columnKey: c.columnKey, reason: c.reason })))}
          onExpandedDetailRowKeysChange={(keys) => log('onExpandedDetailRowKeysChange', keys)}
        />
      </div>
      <pre id="output">{output}</pre>
    </section>
  );
}
