'use client';

// トップページの「帳票」のタブ: 工程ごとの見出しの行(ラベル行)を混ぜた見積の表。下へスクロールしても今の見出しが上に留まる。
import { useState } from 'react';
import { SpreadsheetGrid, numberFormatter, type GridColumn } from '@ishibashi0112/spreadsheet-grid';
import { LINES, type Line } from './data';
import { HERO_GRID_HEIGHT, options } from './shared';

const lineColumns: GridColumn<Line>[] = [
  { key: 'code', title: '品番', width: 120, pinned: 'left' },
  { key: 'name', title: '品名', width: 170 },
  { key: 'spec', title: '仕様', width: 220, flex: 1, minWidth: 200 },
  { key: 'qty', title: '数量', width: 80, align: 'right', editor: { type: 'number', min: 0 }, aggFunc: 'sum' },
  { key: 'unitPrice', title: '単価', width: 110, align: 'right', editor: { type: 'number', min: 0 }, valueFormatter: numberFormatter() },
  { key: 'amount', title: '金額', width: 130, align: 'right', editable: false, getValue: (row) => row.qty * row.unitPrice, valueFormatter: numberFormatter(), aggFunc: 'sum' },
  {
    key: 'status',
    title: '手配',
    width: 104,
    filterType: 'set',
    editor: { type: 'select', options: options(['手配済', '確認中', '未手配']) },
    conditionalFormat: { chips: { 手配済: 'good', 確認中: 'warning', 未手配: 'neutral' } },
  },
];

export function LedgerGrid() {
  const [rows, setRows] = useState(LINES);
  return (
    <SpreadsheetGrid
      rows={rows}
      onRowsChange={setRows}
      columns={lineColumns}
      rowKeyGetter={(row) => row.id}
      height={HERO_GRID_HEIGHT}
      theme="class"
      totalRow
      labelRow={{
        isLabelRow: (row) => row.kind === 'label',
        getLabel: (row) => row.name,
        height: 34,
        sticky: true,
        render: ({ label, sectionRowCount }) => (
          <>
            <span className="rounded bg-blue-600 px-1.5 text-[11px] font-semibold leading-[18px] text-white dark:bg-blue-400 dark:text-[#0b1e3a]">
              工程
            </span>
            <span className="truncate">{label}</span>
            <span className="text-xs font-normal text-fd-muted-foreground">{sectionRowCount} 件</span>
          </>
        ),
      }}
    />
  );
}