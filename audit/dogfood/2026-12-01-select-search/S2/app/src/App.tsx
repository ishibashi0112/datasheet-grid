// 購買の発注明細(サーバーサイド行モデル)。
//   仕入先・品目は入力のたびにサーバーの検索 API で候補を取り(loadOptions)、選ぶと関連する項目も埋める(fillRow)。
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
  type GridSelectEditorOption,
  type ServerSideDataSource,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'
import {
  CURRENCIES,
  PAYMENT_TERMS,
  STATUSES,
  TOTAL_ORDERS,
  WAREHOUSES,
  config,
  fetchOrders,
  getServerOrder,
  patchOrders,
  searchItems,
  searchSuppliers,
  type Item,
  type PurchaseOrder,
  type Supplier,
} from './fakeServer'

const toOptions = (values: readonly string[]): GridSelectEditorOption[] => values.map((value) => ({ value, label: value }))

const warehouseOptions: GridSelectEditorOption[] = WAREHOUSES.map((w) => ({
  value: w.code,
  label: w.name,
  description: w.code,
  searchText: w.kana,
}))
const warehouseNames = new Map(WAREHOUSES.map((w) => [w.code, w.name]))
const paymentTermOptions = toOptions(PAYMENT_TERMS)
const statusOptions = toOptions(STATUSES)

const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// 保存のログ(画面の下に出す)
type SaveLogEntry = { at: string; text: string; ok: boolean | null }
let pushSaveLog: (entry: SaveLogEntry) => void = () => {}

// dataSource はコンポーネントの外で 1 回だけ作る
const dataSource: ServerSideDataSource<PurchaseOrder> = {
  getRows: ({ startIndex, endIndex, query, signal }) => fetchOrders({ startIndex, endIndex, query, signal }),
  updateRows: async ({ updates }) => {
    ;(window as unknown as { __lastUpdates?: unknown }).__lastUpdates = JSON.parse(JSON.stringify(updates.map((u) => ({ rowKey: u.rowKey, changes: u.changes }))))
    // 変わった項目だけをサーバーへ送る(PATCH)
    const patches = updates.map((update) => ({
      id: update.row.id,
      fields: Object.fromEntries(update.changes.map((change) => [change.columnKey, change.newValue])) as Partial<PurchaseOrder>,
    }))
    const text = patches.map((p) => `#${p.id} ${JSON.stringify(p.fields)}`).join(' / ')
    const at = new Date().toLocaleTimeString()
    try {
      await patchOrders(patches)
      pushSaveLog({ at, text, ok: true })
      // サーバーが引き直した行を返す(グリッドのキャッシュへマージされる)
      if (config.normalizeOnSave) return { rows: updates.map((update) => ({ ...getServerOrder(update.row.id)! })) }
    } catch (error) {
      pushSaveLog({ at, text, ok: false })
      throw error
    }
  },
  initialRowCount: TOTAL_ORDERS,
  blockSize: 100,
}

const columns: GridColumn<PurchaseOrder>[] = [
  { key: 'poNumber', title: '発注番号', width: 130, pinned: 'left', editable: false, filterType: 'text' },
  {
    key: 'supplierId',
    title: '仕入先',
    width: 220,
    editable: true,
    editor: {
      type: 'select',
      options: [], // 候補は開いてから取る。今の値の名前は valueFormatter で出す
      loadOptions: async ({ query, signal }) => {
        const suppliers = await searchSuppliers(query, signal)
        return suppliers.map((s) => ({ value: s.id, label: s.name, description: s.id, data: s }))
      },
      fillRow: (option) => {
        const supplier = option.data as Supplier
        // 仕入先が変わったら品目は選び直し
        return {
          supplierName: supplier.name,
          paymentTerms: supplier.paymentTerms,
          currency: supplier.currency,
          itemCode: '',
          itemName: '',
        }
      },
    },
    valueFormatter: ({ row }) => row?.supplierName ?? '',
    filterType: 'text',
  },
  {
    key: 'paymentTerms',
    title: '支払条件',
    width: 170,
    editable: true,
    editor: { type: 'select', options: paymentTermOptions },
    validate: ({ value }) =>
      value === '' || value == null || (PAYMENT_TERMS as readonly string[]).includes(String(value)) ? true : 'マスタに無い支払条件です',
    validationMode: 'reject',
    filterType: 'set',
    filterOptions: paymentTermOptions,
  },
  { key: 'currency', title: '通貨', width: 70, editable: false, filterType: 'set', filterOptions: toOptions(CURRENCIES) },
  {
    key: 'itemCode',
    title: '品目',
    width: 130,
    editable: true,
    editor: {
      type: 'select',
      options: [],
      loadOptions: async ({ query, row, signal }) => {
        if (!row.supplierId) return []
        const items = await searchItems(row.supplierId, query, signal)
        return items.map((item) => ({ value: item.code, label: item.code, description: item.name, searchText: item.kana, data: item }))
      },
      fillRow: (option) => {
        const item = option.data as Item
        return { itemName: item.name, unitPrice: item.price }
      },
    },
    filterType: 'text',
  },
  { key: 'itemName', title: '品名', width: 190, editable: false, filterType: 'text' },
  {
    key: 'warehouse',
    title: '倉庫',
    width: 160,
    editable: true,
    editor: { type: 'select', options: warehouseOptions, search: true },
    valueFormatter: ({ value }) => warehouseNames.get(String(value)) ?? String(value ?? ''),
    filterType: 'set',
    filterOptions: warehouseOptions,
  },
  {
    key: 'status',
    title: '状態',
    width: 100,
    editable: true,
    editor: {
      type: 'select',
      options: statusOptions,
      fillRow: (option, { row }) => {
        if (option.value === '承認済') return { approvedAt: row.approvedAt || today() }
        if (option.value === '下書き' || option.value === '申請中') return { approvedAt: '' }
        return {}
      },
    },
    filterType: 'set',
    filterOptions: statusOptions,
  },
  { key: 'approvedAt', title: '承認日', width: 110, editable: false, filterType: 'date' },
  { key: 'qty', title: '数量', width: 90, align: 'right', editable: true, editor: { type: 'number', min: 1, integer: true }, filterType: 'number' },
  {
    key: 'unitPrice',
    title: '単価',
    width: 100,
    align: 'right',
    editable: true,
    editor: { type: 'number', min: 0 },
    valueFormatter: numberFormatter(),
    filterType: 'number',
  },
  {
    key: 'amount',
    title: '金額',
    width: 120,
    align: 'right',
    editable: false,
    getValue: (row) => (row.qty ?? 0) * (row.unitPrice ?? 0),
    valueFormatter: numberFormatter(),
  },
  { key: 'orderedAt', title: '発注日', width: 110, editable: false, filterType: 'date' },
]

export function App() {
  const gridRef = useRef<SpreadsheetGridHandle<PurchaseOrder>>(null)
  const [refetch, setRefetch] = useState<'skeleton' | 'keep'>('skeleton')
  const [faults, setFaults] = useState(true)
  const [saveLog, setSaveLog] = useState<SaveLogEntry[]>([])
  const [toast, setToast] = useState<string | null>(null)
  pushSaveLog = (entry) => setSaveLog((prev) => [entry, ...prev].slice(0, 6))
  // 開発用: コンソールからハンドルを触る
  useEffect(() => {
    ;(window as unknown as { __grid?: unknown }).__grid = gridRef.current
  })

  const localeText = useMemo(() => ({}), [])

  return (
    <div className="app">
      <header className="toolbar">
        <h1>発注明細</h1>
        <label>
          取り直しの見せ方
          <select value={refetch} onChange={(event) => setRefetch(event.target.value as 'skeleton' | 'keep')}>
            <option value="skeleton">読み込み中の行</option>
            <option value="keep">前の行を薄く</option>
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={faults}
            onChange={(event) => {
              setFaults(event.target.checked)
              config.optionFailRate = event.target.checked ? 0.15 : 0
              config.writeFailRate = event.target.checked ? 0.1 : 0
            }}
          />
          障害を起こす(候補 15% / 保存 10%)
        </label>
        <button type="button" onClick={() => gridRef.current?.refreshServerSide()}>
          最新を取り直す
        </button>
      </header>
      {toast && (
        <div className="toast" role="status" onClick={() => setToast(null)}>
          {toast}
        </div>
      )}
      <div className="grid-area">
        <SpreadsheetGrid
          ref={gridRef}
          dataSource={dataSource}
          columns={columns}
          rowKeyGetter={(row) => row.id}
          height="100%"
          serverSideRefetch={refetch}
          localeText={localeText}
          ariaLabel="発注明細"
          onPasteSkipped={(params) => {
            console.info('[app] onPasteSkipped', JSON.stringify(params.cells?.map((c) => [c.columnKey, c.reason]) ?? params))
          }}
          onServerSideWriteError={(error, { updates }) => {
            console.info('[app] onServerSideWriteError', JSON.stringify(updates.map((u) => ({ rowKey: u.rowKey, changes: u.changes }))))
            setToast(`保存に失敗しました: ${updates.map((u) => u.row.poNumber).join(', ')}(${String((error as Error)?.message ?? error)})`)
          }}
          onServerSideLoadError={(error, params) => {
            console.info('[app] 取得に失敗', params, String(error))
          }}
        />
      </div>
      <section className="save-log" aria-label="保存のログ">
        {saveLog.map((entry, index) => (
          <div key={index} className={entry.ok ? 'ok' : 'ng'}>
            {entry.at} {entry.ok ? '保存' : '失敗'} {entry.text}
          </div>
        ))}
      </section>
    </div>
  )
}
