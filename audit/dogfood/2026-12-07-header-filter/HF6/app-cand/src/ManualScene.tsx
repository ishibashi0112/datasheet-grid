// manualFiltering: 絞り込みはアプリが記述子を読んで行う(1.16 までのやり方)
import { useMemo, useState } from 'react'
import { SpreadsheetGrid, type GridFilterState } from '@ishibashi0112/spreadsheet-grid'
import { createColumns } from './columns'
import { createItems } from './data'
import { applyQuery } from './matchFilter'
import { log } from './log'

const params = new URLSearchParams(location.search)
const hf = params.get('hf')
const headerFilters = hf === 'ops' ? { operators: true } : hf === '1' ? true : undefined
const filterConditions = params.get('fc') === '2' ? 2 : undefined
const ALL = createItems(1500, 99)
const columns = createColumns()

export function ManualScene() {
  const [filters, setFilters] = useState<GridFilterState>({ globalText: '', columnFilters: {} })
  const rows = useMemo(() => applyQuery(ALL, { globalText: filters.globalText, columnFilters: filters.columnFilters }), [filters])
  return (
    <div className="scene">
      <p className="hint" data-testid="manual-count">
        アプリが絞った行: {rows.length} 行
      </p>
      <div className="grid-area">
        <SpreadsheetGrid
          ref={(h) => {
            window.__grid = h
          }}
          rows={rows}
          columns={columns}
          rowKeyGetter={(row) => row.id}
          manualFiltering
          headerFilters={headerFilters}
          filterConditions={filterConditions}
          height={480}
          onFiltersChange={(next) => {
            log('filters', next)
            setFilters(next)
          }}
          onStateChange={(state) => log('state', state)}
        />
      </div>
    </div>
  )
}
