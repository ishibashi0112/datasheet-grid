// 在庫(サーバーサイド行モデル)
import { useEffect, useMemo, useRef } from 'react'
import { SpreadsheetGrid, type GridColumn, type ServerSideDataSource, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import { type Stock } from '../data'
import { fetchStocks, patchStocks, serverConfig } from '../api'
import { exposeGrid, log } from '../debugLog'

const rowKeyGetter = (row: Stock) => row.id

const columns: GridColumn<Stock>[] = [
  { key: 'code', title: '品番', width: 100, editable: false },
  { key: 'name', title: '品名', width: 180, editable: true },
  { key: 'warehouse', title: '倉庫', width: 110, editable: false },
  { key: 'qty', title: '在庫数', width: 90, align: 'right', editable: true, editor: { type: 'number', min: 0 } },
  { key: 'status', title: '状態', width: 110, editable: true, editor: { type: 'select', options: ['在庫あり', '残りわずか', '欠品'].map((v) => ({ value: v, label: v })) } },
]

export function SsrmPage() {
  const gridRef = useRef<SpreadsheetGridHandle<Stock>>(null)
  useEffect(() => {
    exposeGrid('ssrm', gridRef.current)
    window.__e6.app.serverConfig = serverConfig
  })
  const dataSource = useMemo<ServerSideDataSource<Stock>>(
    () => ({
      getRows: ({ startIndex, endIndex, query, signal }) => fetchStocks({ startIndex, endIndex, query, signal }),
      updateRows: async ({ updates }) => {
        await patchStocks(updates.map((u) => ({ rowKey: u.rowKey, changes: Object.fromEntries(u.changes.map((c) => [c.columnKey, c.newValue])) as Partial<Stock> })))
      },
      initialRowCount: 5000,
    }),
    [],
  )
  return (
    <>
      <div className="toolbar">
        <h1>在庫(サーバー)</h1>
      </div>
      <div className="grid-area">
        <SpreadsheetGrid
          ref={gridRef}
          ariaLabel="在庫"
          dataSource={dataSource}
          columns={columns}
          rowKeyGetter={rowKeyGetter}
          createRow={() => ({ id: Date.now(), code: '', name: '', warehouse: '', qty: 0, status: '在庫あり' })}
          newRow
          excelShortcuts
          trackChanges={{ rows: true }}
          onServerSideWriteError={(error) => log('ssrm.writeError', String(error))}
          height="100%"
        />
      </div>
    </>
  )
}
