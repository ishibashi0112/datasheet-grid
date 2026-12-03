// 1.10.0 までの書き方の画面(上げた後も何も書き換えない)
import { useCallback, useMemo, useRef, useState } from 'react'
import {
  SpreadsheetGrid,
  type GridColumn,
  type ServerSideDataSource,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid'
import { createAssets, createOrders, createSteps, type Asset, type Step, type WorkOrder } from './data'
import { canEditOrderCell, createOrderColumnsV1, validateTime } from './columnsV1'
import { getServerRows, log, saveOrders, updateServerRows } from './fakeServer'

declare global {
  interface Window {
    __grid?: SpreadsheetGridHandle<any> | null
  }
}

const orderKey = (row: WorkOrder) => row.id

function exposeHandle<T>(ref: React.RefObject<SpreadsheetGridHandle<T> | null>) {
  return (handle: SpreadsheetGridHandle<T> | null) => {
    ref.current = handle
    window.__grid = handle
  }
}

// ---- 作業台帳(clientSide。変更の追跡・フィルハンドル・検索・合計行・固定行) ----
export function OrdersView() {
  const [rows, setRows] = useState(() => createOrders(2_000))
  const [unsaved, setUnsaved] = useState({ rowCount: 0, cellCount: 0 })
  const [status, setStatus] = useState('')
  const gridRef = useRef<SpreadsheetGridHandle<WorkOrder> | null>(null)
  const columns = useMemo(() => createOrderColumnsV1(), [])
  const target = useMemo<WorkOrder>(
    () => ({ id: -1, code: '目標', title: '月の目標', site: '', assignee: '', category: '', workDate: null, startTime: '09:00', tags: '', recordKind: 'none', record: null, hours: 4000, cost: 5_000_000 }),
    [],
  )
  const lastMonth = useMemo<WorkOrder>(
    () => ({ id: -2, code: '前月', title: '前月の実績', site: '', assignee: '', category: '', workDate: '2026-11-30', startTime: '08:30', tags: '緊急,夜間', recordKind: 'none', record: null, hours: 3812, cost: 4_812_000 }),
    [],
  )

  const onRowsChange = useCallback((next: WorkOrder[]) => {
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
        <h2>作業台帳</h2>
        <button type="button" data-testid="save" disabled={unsaved.rowCount === 0} onClick={() => void save()}>
          保存({unsaved.rowCount} 行・{unsaved.cellCount} セル)
        </button>
        <button type="button" data-testid="csv" onClick={() => log('csv', gridRef.current?.exportCsv({ includeTotalRow: true, includePinnedRows: true }).slice(0, 2000))}>
          CSV を控える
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
          canEditCell={canEditOrderCell}
          height="100%"
          trackChanges
          onChangesChange={(summary) => {
            log('onChangesChange', summary)
            setUnsaved(summary)
          }}
          fillHandle
          find
          totalRow
          pinnedTopRows={[target]}
          pinnedBottomRows={[lastMonth]}
        />
      </div>
    </section>
  )
}

// ---- serverSide(書き戻し) ----
export function ServerView() {
  const gridRef = useRef<SpreadsheetGridHandle<WorkOrder> | null>(null)
  const columns = useMemo(() => createOrderColumnsV1().map((c) => ({ ...c, aggFunc: undefined })), [])
  const dataSource = useMemo<ServerSideDataSource<WorkOrder>>(
    () => ({
      getRows: (params) => getServerRows(params),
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
        <h2>サーバーの作業台帳</h2>
      </header>
      <div className="grid-area">
        <SpreadsheetGrid
          ref={exposeHandle(gridRef)}
          dataSource={dataSource}
          columns={columns}
          rowKeyGetter={orderKey}
          canEditCell={canEditOrderCell}
          height="100%"
          onServerSideWriteError={(error, { updates }) => log('writeError', { message: error instanceof Error ? error.message : String(error), updates: updates.map((u) => ({ rowKey: u.rowKey, changes: u.changes })) })}
        />
      </div>
    </section>
  )
}

// ---- ツリーデータ ----
const assetColumns: GridColumn<Asset>[] = [
  { key: 'name', title: '設備', width: 220, editable: true },
  { key: 'inspectedOn', title: '点検日', width: 130, editable: true, editor: { type: 'date' } },
  { key: 'startTime', title: '開始', width: 80, editable: true, validate: validateTime },
  { key: 'tags', title: 'タグ', width: 140, editable: true },
  { key: 'hours', title: '工数', width: 80, align: 'right', editable: true, editor: { type: 'number', min: 0 }, aggFunc: 'sum' },
]
const assetKey = (row: Asset) => row.id
const assetParent = (row: Asset) => row.parentId

export function TreeView() {
  const [rows, setRows] = useState(createAssets)
  const gridRef = useRef<SpreadsheetGridHandle<Asset> | null>(null)
  return (
    <section className="view">
      <header className="toolbar">
        <h2>設備の階層</h2>
      </header>
      <div className="grid-area">
        <SpreadsheetGrid
          ref={exposeHandle(gridRef)}
          rows={rows}
          onRowsChange={(next) => {
            log('onRowsChange', { length: next.length })
            setRows(next)
          }}
          columns={assetColumns}
          rowKeyGetter={assetKey}
          treeData={{ getParentKey: assetParent, column: 'name', defaultOpenDepth: 1 }}
          trackChanges
          fillHandle
          height="100%"
        />
      </div>
    </section>
  )
}

// ---- 行グルーピング ----
export function GroupView() {
  const [rows, setRows] = useState(() => createOrders(300, 5))
  const gridRef = useRef<SpreadsheetGridHandle<WorkOrder> | null>(null)
  const columns = useMemo(
    () =>
      createOrderColumnsV1().map((c) => (c.key === 'site' || c.key === 'category' ? { ...c, rowGroup: true } : c)),
    [],
  )
  return (
    <section className="view">
      <header className="toolbar">
        <h2>拠点 × 区分</h2>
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
          canEditCell={canEditOrderCell}
          height="100%"
          totalRow
        />
      </div>
    </section>
  )
}

// ---- ラベル行 ----
const stepColumns: GridColumn<Step>[] = [
  { key: 'name', title: '作業', width: 200, editable: true },
  { key: 'workDate', title: '作業日', width: 130, editable: true, editor: { type: 'date' } },
  { key: 'startTime', title: '開始', width: 80, editable: true, validate: validateTime },
  { key: 'tags', title: 'タグ', width: 140, editable: true },
  { key: 'hours', title: '工数', width: 80, align: 'right', editable: true, editor: { type: 'number', min: 0 }, aggFunc: 'sum' },
]
const stepKey = (row: Step) => row.id

export function LabelView() {
  const [rows, setRows] = useState(createSteps)
  const gridRef = useRef<SpreadsheetGridHandle<Step> | null>(null)
  return (
    <section className="view">
      <header className="toolbar">
        <h2>工程表</h2>
      </header>
      <div className="grid-area">
        <SpreadsheetGrid
          ref={exposeHandle(gridRef)}
          rows={rows}
          onRowsChange={(next) => {
            log('onRowsChange', { length: next.length })
            setRows(next)
          }}
          columns={stepColumns}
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
