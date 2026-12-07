// テスト用の表(アプリの列定義・データをそのまま使い、通知を記録する)
import { useState, type Ref } from 'react'
import {
  SpreadsheetGrid,
  type GridFilterState,
  type GridState,
  type ServerSideDataSource,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid'
import { createColumns } from '../columns'
import { createItems, type Item } from '../data'

export type Recorded = { type: 'filters' | 'state' | 'sort' | 'active'; value: unknown }

export function InventoryGrid(props: {
  record: Recorded[]
  gridRef?: Ref<SpreadsheetGridHandle<Item>>
  count?: number
  initialState?: Partial<Omit<GridState, 'version'>>
  extra?: Record<string, unknown>
}) {
  const [rows, setRows] = useState(() => createItems(props.count ?? 300))
  const [columns, setColumns] = useState(createColumns)
  return (
    <>
      <input aria-label="前の入力欄" />
      <SpreadsheetGrid
        ref={props.gridRef}
        rows={rows}
        onRowsChange={setRows}
        columns={columns}
        onColumnsChange={setColumns}
        rowKeyGetter={(row) => row.id}
        showFilterChipBar
        initialState={props.initialState}
        onFiltersChange={(f: GridFilterState) => props.record.push({ type: 'filters', value: structuredClone(f) })}
        onStateChange={(s) => props.record.push({ type: 'state', value: structuredClone(s) })}
        onSortChange={(s) => props.record.push({ type: 'sort', value: structuredClone(s) })}
        onActiveCellChange={(c) => props.record.push({ type: 'active', value: c ? [c.rowIndex, c.columnKey] : null })}
        {...props.extra}
      />
      <input aria-label="後の入力欄" />
    </>
  )
}

export function ServerGrid(props: { queries: unknown[]; gridRef?: Ref<SpreadsheetGridHandle<Item>>; extra?: Record<string, unknown> }) {
  const [dataSource] = useState<ServerSideDataSource<Item>>(() => {
    const all = createItems(500, 7)
    return {
      getRows: async ({ startIndex, endIndex, query }) => {
        props.queries.push(structuredClone(query))
        return { rows: all.slice(startIndex, endIndex), totalRowCount: all.length }
      },
    }
  })
  return <SpreadsheetGrid ref={props.gridRef} dataSource={dataSource} columns={createColumns()} rowKeyGetter={(row) => row.id} {...props.extra} />
}
