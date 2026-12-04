import { useEffect, useRef, useState } from 'react';
import { DIFF, DECO, ONLY } from '../diffSetup';
import { SpreadsheetGrid, numberFormatter, type GridColumn, type GridRangeDecoration, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import { createQuote, type QuoteLine } from '../data';
import { logEvent, rd6 } from '../fakeServer';

const columns: GridColumn<QuoteLine>[] = [
  { key: 'name', title: '項目', width: 200, editable: true },
  { key: 'qty', title: '数量', width: 80, align: 'right', editable: true, editor: { type: 'number' }, aggFunc: 'sum' },
  { key: 'unit', title: '単位', width: 70, editable: true },
  { key: 'price', title: '単価', width: 110, align: 'right', editable: true, editor: { type: 'number' }, valueFormatter: numberFormatter() },
  {
    key: 'amount',
    title: '金額',
    width: 120,
    align: 'right',
    editable: false,
    getValue: (row) => (row.kind === 'label' ? null : (row.qty ?? 0) * (row.price ?? 0)),
    valueFormatter: numberFormatter(),
    aggFunc: 'sum',
  },
];

// 前の版: 試験の節に「性能試験」があった(削除)・基本設計の数量が 4 だった(変更)・受入支援は無かった(追加)
const labelsBaseline: QuoteLine[] = (() => {
  const base = createQuote().filter((r) => r.id !== 'q7').map((r) => (r.id === 'q1' ? { ...r, qty: 4 } : r));
  base.push({ id: 'q8', name: '性能試験', qty: 2, unit: '人日', price: 65000 });
  return base;
})();
// ラベル行 L2 をまたぐ範囲(ラベル行は対象外なので枠が分かれるはず)
const labelDecos: GridRangeDecoration[] = [
  { id: 'cross', rowKeys: ['q2', 'L2', 'q3'], columnKeys: ['qty', 'unit', 'price'], label: '確認中', color: '#d97706' },
];

export function LabelsView() {
  const gridRef = useRef<SpreadsheetGridHandle<QuoteLine>>(null);
  const [rows, setRows] = useState(createQuote);
  const [unsaved, setUnsaved] = useState(0);
  useEffect(() => {
    rd6.handles.labels = gridRef;
  }, []);
  return (
    <>
      <div className="toolbar">
        <span className="status" data-testid="summary">未保存 {unsaved} 行</span>
      </div>
      <div className="grid-area">
        <SpreadsheetGrid
          ref={gridRef}
          rows={rows}
          onRowsChange={(next) => {
            logEvent('labels:onRowsChange', { length: next.length });
            setRows(next);
          }}
          columns={columns}
          rowKeyGetter={(row) => row.id}
          labelRow={{ isLabelRow: (row) => row.kind === 'label', getLabel: (row) => row.name, sticky: true }}
          height="100%"
          trackChanges={DIFF ? { baseline: labelsBaseline, showRemoved: true, changedOnly: ONLY } : true}
          rangeDecorations={DECO ? labelDecos : undefined}
          onChangesChange={(s) => setUnsaved(s.rowCount)}
          totalRow
        />
      </div>
    </>
  );
}
