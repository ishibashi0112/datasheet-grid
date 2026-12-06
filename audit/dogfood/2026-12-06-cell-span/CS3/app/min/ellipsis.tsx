// 最小再現: 結合のセルの文字は収まらないとき「…」にならず途中で切れる(ふつうのセルは「…」)
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

type Row = { id: number; name: string }
const rows: Row[] = [
  { id: 1, name: '株式会社山田製作所 東京本社' },
  { id: 2, name: '株式会社山田製作所 東京本社' },
  { id: 3, name: '株式会社佐藤商店 大阪支店' },
]
const columns: GridColumn<Row>[] = [
  { key: 'name', title: '結合あり', width: 140, spanRows: true },
  { key: 'plain', title: '結合なし', width: 140, getValue: (r) => r.name },
]
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div style={{ padding: 16, fontFamily: 'sans-serif' }}>
      <SpreadsheetGrid rows={rows} columns={columns} rowKeyGetter={(r) => r.id} height={200} />
    </div>
  </StrictMode>,
)
