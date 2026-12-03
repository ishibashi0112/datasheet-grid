// 新しいエディタへ書き換えた画面
import { useCallback, useMemo, useRef, useState } from 'react'
import {
  SpreadsheetGrid,
  type GridColumn,
  type ServerSideDataSource,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid'
import { TAGS } from './data'
import { canEditOrderCellV2, createOrderColumnsV2 } from './columnsV2'
import { createAssetsV2, createOrdersV2, createStepsV2, migrateOrders, type AssetV2, type StepV2, type WorkOrderV2 } from './dataV2'
import { getServerRows, log, saveOrders, updateServerRows } from './fakeServer'

const orderKey = (row: WorkOrderV2) => row.id
const TAG_VALUE_OPTIONS = TAGS.map((t) => ({ value: t, label: t }))

function exposeHandle<T>(ref: React.RefObject<SpreadsheetGridHandle<T> | null>) {
  return (handle: SpreadsheetGridHandle<T> | null) => {
    ref.current = handle
    window.__grid = handle
  }
}

declare global {
  interface Window {
    __rows?: unknown[]
  }
}

// ---- 作業台帳 ----
export function OrdersViewV2() {
  const [rows, setRows] = useState(() => createOrdersV2(2_000))
  const [unsaved, setUnsaved] = useState({ rowCount: 0, cellCount: 0 })
  const [status, setStatus] = useState('')
  const gridRef = useRef<SpreadsheetGridHandle<WorkOrderV2> | null>(null)
  const columns = useMemo(() => createOrderColumnsV2(), [])
  const target = useMemo<WorkOrderV2>(
    () => ({ id: -1, code: '目標', title: '月の目標', site: '', assignee: '', category: '', workDate: null, startTime: '09:00', tags: ['urgent'], recordKind: 'none', record: null, completedAt: '2026-12-31T17:00', hours: 4000, cost: 5_000_000 }),
    [],
  )
  const lastMonth = useMemo<WorkOrderV2>(
    () => ({ id: -2, code: '前月', title: '前月の実績', site: '', assignee: '', category: '', workDate: '2026-11-30', startTime: '08:30', tags: ['urgent', 'night'], recordKind: 'check', record: true, completedAt: '2026-11-30T18:45', hours: 3812, cost: 4_812_000 }),
    [],
  )
  window.__rows = rows

  const onRowsChange = useCallback((next: WorkOrderV2[]) => {
    log('onRowsChange', { length: next.length })
    setRows(next)
  }, [])

  const save = async () => {
    const grid = gridRef.current
    if (!grid) return
    const changes = grid.getChanges()
    if (changes.rowCount === 0) return
    setStatus('保存中…')
    try {
      await saveOrders(changes.rows.map(({ rowKey, columnKeys, row }) => ({ id: rowKey, values: Object.fromEntries(columnKeys.map((k) => [k, (row as Record<string, unknown>)[k]])) })))
      grid.markChangesSaved(changes)
      setStatus('保存しました')
    } catch (error) {
      setStatus(error instanceof Error ? error.message : '保存に失敗しました')
    }
  }

  return (
    <section className="view">
      <header className="toolbar">
        <h2>作業台帳(新しいエディタ)</h2>
        <button type="button" data-testid="save" disabled={unsaved.rowCount === 0} onClick={() => void save()}>
          保存({unsaved.rowCount} 行・{unsaved.cellCount} セル)
        </button>
        <button type="button" data-testid="csv" onClick={() => log('csv', gridRef.current?.exportCsv({ includeTotalRow: true, includePinnedRows: true }).slice(0, 3000))}>
          CSV を控える
        </button>
        <button type="button" data-testid="export" onClick={() => log('export', gridRef.current?.getExportData({ includePinnedRows: true })?.rows?.slice(0, 6))}>
          getExportData
        </button>
        <span data-testid="status">{status}</span>
      </header>
      <div className="grid-area">
        <SpreadsheetGrid
          ref={exposeHandle(gridRef)}
          rows={rows}
          columns={columns}
          onRowsChange={onRowsChange}
          rowKeyGetter={orderKey}
          canEditCell={canEditOrderCellV2}
          height="100%"
          trackChanges
          onChangesChange={(summary) => {
            log('onChangesChange', summary)
            setUnsaved(summary)
          }}
          fillHandle
          find
          totalRow
          excelShortcuts
          pinnedTopRows={[target]}
          pinnedBottomRows={[lastMonth]}
        />
      </div>
    </section>
  )
}

// ---- serverSide ----
export function ServerViewV2() {
  const gridRef = useRef<SpreadsheetGridHandle<WorkOrderV2> | null>(null)
  const columns = useMemo(() => createOrderColumnsV2().map((c) => ({ ...c, aggFunc: undefined })), [])
  const dataSource = useMemo<ServerSideDataSource<WorkOrderV2>>(
    () => ({
      getRows: async (params) => {
        log('getRows', { start: params.startIndex, query: params.query })
        const result = await getServerRows(params)
        // サーバーの行は 1.10 の形なので、ここで新しい形へ直す(本当のアプリでは API が配列を返す)
        return { rows: migrateOrders(result.rows, 1000 + params.startIndex), totalRowCount: result.totalRowCount }
      },
      updateRows: async ({ updates }) => {
        await updateServerRows(updates.map((u) => ({ rowKey: u.rowKey, changes: u.changes.map((c) => ({ columnKey: c.columnKey, newValue: c.newValue })) })))
      },
      initialRowCount: 20_000,
      blockSize: 100,
    }),
    [],
  )
  return (
    <section className="view">
      <header className="toolbar">
        <h2>サーバーの作業台帳(新しいエディタ)</h2>
      </header>
      <div className="grid-area">
        <SpreadsheetGrid
          ref={exposeHandle(gridRef)}
          dataSource={dataSource}
          columns={columns}
          rowKeyGetter={orderKey}
          canEditCell={canEditOrderCellV2}
          height="100%"
          onServerSideWriteError={(error, { updates }) => log('writeError', { message: error instanceof Error ? error.message : String(error), updates: updates.map((u) => ({ rowKey: u.rowKey, changes: u.changes })) })}
        />
      </div>
    </section>
  )
}

// ---- ツリー ----
const assetColumnsV2: GridColumn<AssetV2>[] = [
  { key: 'name', title: '設備', width: 220, editable: true },
  { key: 'inspectedOn', title: '点検日', width: 130, editable: true, editor: { type: 'date', picker: 'calendar' } },
  { key: 'startTime', title: '開始', width: 90, editable: true, editor: { type: 'time', picker: 'list', step: 30 } },
  { key: 'tags', title: 'タグ', width: 160, editable: true, editor: { type: 'select', multiple: true, options: TAG_VALUE_OPTIONS } },
  { key: 'hours', title: '工数', width: 80, align: 'right', editable: true, editor: { type: 'number', min: 0 }, aggFunc: 'sum' },
]
const assetKey = (row: AssetV2) => row.id
const assetParent = (row: AssetV2) => row.parentId

export function TreeViewV2() {
  const [rows, setRows] = useState(createAssetsV2)
  const gridRef = useRef<SpreadsheetGridHandle<AssetV2> | null>(null)
  window.__rows = rows
  return (
    <section className="view">
      <header className="toolbar">
        <h2>設備の階層(新しいエディタ)</h2>
      </header>
      <div className="grid-area">
        <SpreadsheetGrid
          ref={exposeHandle(gridRef)}
          rows={rows}
          onRowsChange={(next) => {
            log('onRowsChange', { length: next.length })
            setRows(next)
          }}
          columns={assetColumnsV2}
          rowKeyGetter={assetKey}
          treeData={{ getParentKey: assetParent, column: 'name', defaultOpenDepth: 1 }}
          trackChanges
          fillHandle
          find
          height="100%"
        />
      </div>
    </section>
  )
}

// ---- 行グルーピング ----
export function GroupViewV2({ byTags = false }: { byTags?: boolean }) {
  const [rows, setRows] = useState(() => createOrdersV2(300, 5))
  const gridRef = useRef<SpreadsheetGridHandle<WorkOrderV2> | null>(null)
  window.__rows = rows
  const columns = useMemo(
    () =>
      createOrderColumnsV2().map((c) =>
        byTags ? (c.key === 'tags' ? { ...c, rowGroup: true } : c) : c.key === 'site' || c.key === 'category' ? { ...c, rowGroup: true } : c,
      ),
    [byTags],
  )
  return (
    <section className="view">
      <header className="toolbar">
        <h2>{byTags ? 'タグでグループ' : '拠点 × 区分'}(新しいエディタ)</h2>
      </header>
      <div className="grid-area">
        <SpreadsheetGrid
          ref={exposeHandle(gridRef)}
          rows={rows}
          onRowsChange={(next) => {
            log('onRowsChange', { length: next.length })
            setRows(next)
          }}
          columns={columns}
          rowKeyGetter={orderKey}
          canEditCell={canEditOrderCellV2}
          height="100%"
          totalRow
          find
        />
      </div>
    </section>
  )
}

// ---- ラベル行 ----
const stepColumnsV2: GridColumn<StepV2>[] = [
  { key: 'name', title: '作業', width: 200, editable: true },
  { key: 'workDate', title: '作業日', width: 130, editable: true, editor: { type: 'date', picker: 'calendar' } },
  { key: 'startTime', title: '開始', width: 80, editable: true, editor: { type: 'time' } },
  { key: 'tags', title: 'タグ', width: 160, editable: true, editor: { type: 'select', multiple: true, search: true, options: TAG_VALUE_OPTIONS }, filterType: 'set' },
  { key: 'hours', title: '工数', width: 80, align: 'right', editable: true, editor: { type: 'number', min: 0 }, aggFunc: 'sum' },
]
const stepKey = (row: StepV2) => row.id

export function LabelViewV2() {
  const [rows, setRows] = useState(createStepsV2)
  const gridRef = useRef<SpreadsheetGridHandle<StepV2> | null>(null)
  window.__rows = rows
  return (
    <section className="view">
      <header className="toolbar">
        <h2>工程表(新しいエディタ)</h2>
      </header>
      <div className="grid-area">
        <SpreadsheetGrid
          ref={exposeHandle(gridRef)}
          rows={rows}
          onRowsChange={(next) => {
            log('onRowsChange', { length: next.length })
            setRows(next)
          }}
          columns={stepColumnsV2}
          rowKeyGetter={stepKey}
          labelRow={{ isLabelRow: (row) => row.kind === 'label', getLabel: (row) => row.name, sticky: true }}
          trackChanges
          fillHandle
          find
          totalRow
          height="100%"
        />
      </div>
    </section>
  )
}
