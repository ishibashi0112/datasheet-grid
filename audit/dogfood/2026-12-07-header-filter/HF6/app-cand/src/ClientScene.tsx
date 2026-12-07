import { useMemo, useRef, useState } from 'react'
import {
  SpreadsheetGrid,
  type GridColumn,
  type GridFilterState,
  type GridState,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid'
import { GridAskBar, type GridAsk } from '@ishibashi0112/spreadsheet-grid/ai'
import { columnGroups, createColumns } from './columns'
import { createItems, type Item } from './data'
import { log } from './log'

const params = new URLSearchParams(location.search)
const paged = params.get('paged') === '1'
const dark = params.get('theme') === 'dark'
const withInit = params.get('init') === '1'
// 1.17 の見出しのフィルター欄と 2 つの条件(?hf=1 / ?hf=ops、?fc=2)
const hf = params.get('hf')
const headerFilters = hf === 'ops' ? { operators: true } : hf === '1' ? true : undefined
const filterConditions = params.get('fc') === '2' ? 2 : undefined

// 擬似の AI。決まった文に決まった答えを返す(構造化出力の形)
const ask: GridAsk = async (request) => {
  window.__askRequests.push(JSON.parse(JSON.stringify(request)))
  await new Promise((r) => setTimeout(r, 200))
  if (request.text.includes('東京')) {
    return {
      mode: 'replace',
      filters: [
        { column: 'warehouse', op: 'equals', value: '東京', values: null, to: null },
        { column: 'stock', op: '<=', value: '10', values: null, to: null },
      ],
      sort: [{ column: 'price', direction: 'desc' }],
      search: null,
      hide: [],
      show: [],
      unsupported: null,
    }
  }
  if (request.text.includes('ボールペン')) {
    return {
      mode: 'refine',
      filters: [{ column: 'name', op: 'startsWith', value: 'ボールペン', values: null, to: null }],
      sort: null,
      search: null,
      hide: [],
      show: [],
      unsupported: null,
    }
  }
  return { mode: 'replace', filters: [], sort: null, search: null, hide: [], show: [], unsupported: 'わかりません' }
}

const target: Item = {
  id: -1,
  code: '目標',
  name: '',
  category: '',
  warehouse: '',
  price: 5000,
  stock: 100,
  arrival: null,
  updated: '',
  owner: '',
  rank: 3,
  memo: '',
}

const INIT: Omit<GridState, 'version' | 'columnWidths' | 'columns'> | undefined = withInit
  ? {
      filters: {
        globalText: '',
        columnFilters: {
          category: { kind: 'set', mode: 'exclude', values: ['梱包材'] },
          stock: { kind: 'numberSet', condition: { mode: 'comparison', operator: '>=', value: 50 }, set: null },
        },
      },
      sort: [{ columnKey: 'price', direction: 'asc' }],
    }
  : undefined

// applyState でまとめて入れる条件(1.16 の書き方の記述子)
const ALL_KINDS: GridFilterState = {
  globalText: '',
  columnFilters: {
    code: { kind: 'text', value: '1' },
    name: { kind: 'textSet', condition: { mode: 'startsWith', value: 'ボール' }, set: null },
    category: { kind: 'set', values: ['文具', '工具'] },
    warehouse: { kind: 'select', value: '大阪' },
    price: { kind: 'number', raw: '>=1000', parsed: { mode: 'comparison', operator: '>=', value: 1000 } },
    stock: { kind: 'numberSet', condition: { mode: 'range', min: 10, max: 200 }, set: { mode: 'exclude', values: ['100'] } },
    arrival: { kind: 'dateSet', condition: { mode: 'onOrAfter', value: '2026-03-01' }, set: null },
    updated: { kind: 'date', value: '2026-0' },
    owner: { kind: 'custom', value: 'やま' },
  },
}

export function ClientScene() {
  const [rows, setRows] = useState(() => createItems(2000))
  const [columns, setColumns] = useState<GridColumn<Item>[]>(createColumns)
  const gridRef = useRef<SpreadsheetGridHandle<Item>>(null)
  const [shown, setShown] = useState<string>('')
  const [lastFilters, setLastFilters] = useState<string>('(まだ変えていません)')
  const pinnedTop = useMemo(() => [target], [])

  const setHandle = (handle: SpreadsheetGridHandle<Item> | null) => {
    gridRef.current = handle
    window.__grid = handle
  }

  return (
    <div className="scene">
      <GridAskBar grid={gridRef} columns={columns} ask={ask} examples={['東京の在庫が10以下を高い順に', 'ボールペンだけ']} theme={dark ? 'dark' : 'light'} />
      <div className="toolbar">
        <button type="button" onClick={() => localStorage.setItem('hf6-view', JSON.stringify(gridRef.current?.getState()))}>
          表示を保存
        </button>
        <button
          type="button"
          onClick={() => {
            const saved = localStorage.getItem('hf6-view')
            if (saved) gridRef.current?.applyState(JSON.parse(saved))
          }}
        >
          表示を呼び出す
        </button>
        <button type="button" onClick={() => gridRef.current?.applyState({ filters: ALL_KINDS })}>
          条件をまとめて入れる
        </button>
        <button type="button" onClick={() => gridRef.current?.applyState({ filters: { globalText: '', columnFilters: {} }, sort: [] })}>
          条件を外す
        </button>
        <button type="button" onClick={() => gridRef.current?.openFilterManager()}>
          フィルターの管理
        </button>
        <button
          type="button"
          onClick={() => {
            const data = gridRef.current?.getExportData()
            const csv = gridRef.current?.exportCsv() ?? ''
            setShown(`エクスポート: ${data?.rows.length ?? 0} 行 / CSV ${csv.split('\n').length - 1} 行`)
            log('export', { rows: data?.rows.length, head: data?.rows.slice(0, 3).map((r) => r.map((c) => c.text)), csvHead: csv.split('\n').slice(0, 3) })
          }}
        >
          書き出し
        </button>
        <input aria-label="作業メモ" placeholder="作業メモ" className="memo-input" />
        <span className="shown">{shown}</span>
      </div>
      <div className="grid-area">
        <SpreadsheetGrid
          ref={setHandle}
          rows={rows}
          columns={columns}
          onRowsChange={(next) => {
            log('rows', next.length)
            setRows(next)
          }}
          onColumnsChange={(next) => {
            log('columns', next.map((c) => `${c.key}${c.pinned ? ':' + c.pinned : ''}${c.visible === false ? ':hidden' : ''}`))
            setColumns(next)
          }}
          rowKeyGetter={rowKey}
          columnGroups={columnGroups}
          pinnedTopRows={pinnedTop}
          showFilterChipBar
          find
          headerFilters={headerFilters}
          filterConditions={filterConditions}
          pagination={paged ? { pageSize: 50 } : undefined}
          initialState={INIT}
          theme={dark ? 'dark' : 'light'}
          height={520}
          onFiltersChange={(filters) => {
            log('filters', filters)
            setLastFilters(JSON.stringify(filters.columnFilters))
          }}
          onStateChange={(state) => log('state', state)}
          onSortChange={(sort) => log('sort', sort)}
          onPageChange={(info) => log('page', info)}
          onActiveCellChange={(cell) => log('active', cell ? { row: cell.rowIndex, col: cell.columnKey } : null)}
        />
      </div>
      <pre className="descriptor" data-testid="descriptor">
        {lastFilters}
      </pre>
    </div>
  )
}

const rowKey = (row: Item) => row.id
