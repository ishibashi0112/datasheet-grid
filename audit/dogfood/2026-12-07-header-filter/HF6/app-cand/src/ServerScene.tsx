import { useState } from 'react'
import { SpreadsheetGrid, type ServerSideDataSource } from '@ishibashi0112/spreadsheet-grid'
import { createColumns } from './columns'
import type { Item } from './data'
import { failNextRequest, fetchItems, saveItems } from './fakeServer'
import { log } from './log'

const params = new URLSearchParams(location.search)
const keep = params.get('refetch') === 'keep'
const hf = params.get('hf')
const headerFilters = hf === 'ops' ? { operators: true } : hf === '1' ? true : undefined
const filterConditions = params.get('fc') === '2' ? 2 : undefined

const dataSource: ServerSideDataSource<Item> = {
  getRows: ({ startIndex, endIndex, query, signal }) => fetchItems({ startIndex, endIndex, query, signal }),
  updateRows: async ({ updates }) => {
    await saveItems(updates.map((u) => u.row))
  },
  initialRowCount: 20_000,
}

const columns = createColumns().map((c) =>
  c.filterType === 'set' || c.filterType === 'select' || c.key === 'owner' ? c : c,
)

export function ServerScene() {
  const [errors, setErrors] = useState(0)
  return (
    <div className="scene">
      <div className="toolbar">
        <button type="button" onClick={failNextRequest}>
          次の取得を失敗させる
        </button>
        <span>取得の失敗: {errors}</span>
      </div>
      <div className="grid-area">
        <SpreadsheetGrid
          ref={(h) => {
            window.__grid = h
          }}
          dataSource={dataSource}
          columns={columns}
          rowKeyGetter={(row) => row.id}
          height={480}
          headerFilters={headerFilters}
          filterConditions={filterConditions}
          serverSideRefetch={keep ? 'keep' : 'skeleton'}
          onServerSideLoadError={() => setErrors((n) => n + 1)}
          onFiltersChange={(f) => log('filters', f)}
          onStateChange={(s) => log('state', s)}
        />
      </div>
    </div>
  )
}
