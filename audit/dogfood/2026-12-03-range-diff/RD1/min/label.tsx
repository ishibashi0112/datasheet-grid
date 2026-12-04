// 最小再現: 名札が上の行の文字を隠すか(文字の列 → 数値の列にまたがる範囲・compact)
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid';
import '@ishibashi0112/spreadsheet-grid/style.css';

type Row = { id: number; name: string; dept: string; q1: number; q2: number };
const names = ['給与手当', '旅費交通費', 'ソフトウェア利用料', '広告宣伝費', '採用教育費', '水道光熱費', '研究開発費', '業務委託費'];
const rows: Row[] = Array.from({ length: 30 }, (_, i) => ({ id: i, name: names[i % names.length]!, dept: '営業部', q1: 12345 + i * 1000, q2: 54321 + i }));
const columns: GridColumn<Row>[] = [
  { key: 'name', title: '科目', width: 170 },
  { key: 'dept', title: '部門', width: 110 },
  { key: 'q1', title: '1Q', width: 110, align: 'right' },
  { key: 'q2', title: '2Q', width: 110, align: 'right' },
];
const p = new URLSearchParams(location.search);
const density = (p.get('density') ?? 'standard') as 'compact' | 'standard' | 'comfortable';
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SpreadsheetGrid
      rows={rows}
      columns={columns}
      rowKeyGetter={(row) => row.id}
      density={density}
      height={500}
      rangeDecorations={[
        // 文字 → 数値(左に寄る)
        { id: 'a', rowKeys: [3, 4], columnKeys: ['name', 'q1'], label: 'AI が更新した範囲', color: '#7c3aed' },
        // 両端が文字(右に寄る)
        { id: 'b', rowKeys: [7], columnKeys: ['name', 'dept'], label: '確認中', color: '#d97706' },
        // 数値 → 数値(左)
        { id: 'c', rowKeys: [10], columnKeys: ['q1', 'q2'], label: '鈴木 一郎(経理)', color: '#059669' },
        // 数値の列 1 つに長い名札
        { id: 'd', rowKeys: [13], columnKeys: ['q2'], label: '高橋 美咲(経営企画)', color: '#c026d3' },
      ]}
    />
  </StrictMode>,
);
