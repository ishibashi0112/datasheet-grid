// 発注明細: 探して直して保存する、いちばん使う画面。
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
  type GridColumnEditor,
  type GridColumnGroup,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid'
import {
  DEPTS,
  GOODS_CATEGORIES,
  STATUS_OPTIONS,
  SUPPLIERS,
  TAG_OPTIONS,
  createPurchaseLines,
  type PurchaseLine,
} from './data'
import { saveToServer } from './fakeServer'
import { track } from './log'
import { copyProps, findProps } from './flags'

const yen = numberFormatter()
const SUPPLIER_OPTIONS = SUPPLIERS.map((name) => ({ value: name, label: name }))
const GOODS_EDITOR: GridColumnEditor<PurchaseLine> = { type: 'select', options: GOODS_CATEGORIES }
const categoryLabel = new Map(GOODS_CATEGORIES.map((o) => [o.value, o.label]))

const columns: GridColumn<PurchaseLine>[] = [
  { key: 'poNo', title: '発注番号', width: 130, pinned: 'left', readOnly: true },
  { key: 'kind', title: '種別', width: 70, editable: false, filterType: 'set' },
  {
    key: 'supplier',
    title: '仕入先',
    width: 180,
    editable: true,
    editor: { type: 'select', options: SUPPLIER_OPTIONS, search: true, allowFreeText: true },
    filterType: 'text',
  },
  {
    key: 'item',
    title: '品名',
    width: 170,
    filterType: 'text',
    validationMode: 'reject',
    validate: ({ value }) => {
      const text = String(value ?? '')
      if (text.trim() === '') return '品名は必須です'
      if (text.length > 20) return '品名は 20 文字までです'
      return true
    },
  },
  {
    key: 'category',
    title: '区分',
    width: 110,
    // 物品は候補から選ぶ、役務は自由に書く
    editor: { type: 'text' },
    editorForRow: (row) => (row.kind === '物品' ? GOODS_EDITOR : undefined),
    valueFormatter: ({ value }) => categoryLabel.get(String(value)) ?? String(value ?? ''),
  },
  {
    key: 'dept',
    title: '部署',
    width: 90,
    // 値はコード、画面は部署名
    valueFormatter: ({ value }) => DEPTS[String(value)] ?? String(value ?? ''),
  },
  { key: 'qty', title: '数量', width: 80, align: 'right', editor: { type: 'number', min: 1, integer: true }, aggFunc: 'sum', filterType: 'number' },
  {
    key: 'price',
    title: '単価',
    width: 100,
    align: 'right',
    editor: { type: 'number', min: 0 },
    valueFormatter: yen,
    filterType: 'number',
    conditionalFormat: { colorScale: {} },
  },
  {
    key: 'amount',
    title: '金額',
    width: 110,
    align: 'right',
    editable: false,
    getValue: (row) => (row.qty ?? 0) * (row.price ?? 0),
    valueFormatter: yen,
    aggFunc: 'sum',
  },
  {
    key: 'status',
    title: '状態',
    width: 100,
    editor: { type: 'select', options: STATUS_OPTIONS },
    filterType: 'set',
    conditionalFormat: { chips: { 下書き: 'neutral', 申請中: 'info', 承認済: 'good', 発注済: 'warning' } },
  },
  { key: 'tags', title: 'タグ', width: 150, editor: { type: 'select', multiple: true, options: TAG_OPTIONS } },
  { key: 'due', title: '納期', width: 120, editor: { type: 'date' }, filterType: 'date' },
  { key: 'note', title: '備考', width: 200, filterType: 'text' },
]

const columnGroups: GridColumnGroup[] = [
  { key: 'money', title: '金額', children: ['qty', 'price', 'amount'] },
]

const target: PurchaseLine = {
  id: 'budget',
  poNo: '予算',
  kind: '物品',
  supplier: '',
  item: '(東京)予算枠',
  category: '',
  dept: '',
  qty: 5000,
  price: null,
  status: '',
  tags: [],
  due: '',
  note: '東京本社の予算',
}

let newId = 0

export function PurchaseGrid() {
  const gridRef = useRef<SpreadsheetGridHandle<PurchaseLine>>(null)
  const [rows, setRows] = useState(() => createPurchaseLines(300))
  const [unsaved, setUnsaved] = useState({ rowCount: 0, cellCount: 0, addedCount: 0, removedCount: 0 })
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)

  const rowKeyGetter = useCallback((row: PurchaseLine) => row.id, [])
  const createRow = useCallback(
    (): PurchaseLine => ({
      id: `N${++newId}`,
      poNo: '(新規)',
      kind: '物品',
      supplier: '',
      item: '',
      category: '',
      dept: 'D01',
      qty: null,
      price: null,
      status: '下書き',
      tags: [],
      due: '',
      note: '',
    }),
    [],
  )
  // 発注済の行は状態以外を直せない
  const canEditCell = useCallback(
    (_r: number, _c: number, row: PurchaseLine, column: GridColumn<PurchaseLine>) => row.status !== '発注済' || column.key === 'status',
    [],
  )

  const onRowsChange = useCallback((next: PurchaseLine[]) => {
    track('purchase', 'onRowsChange', { length: next.length })
    setRows(next)
  }, [])

  const save = async () => {
    const grid = gridRef.current
    if (!grid) return
    grid.commitNewRow()
    if (grid.getInvalidCells().length > 0) {
      setMessage('入力エラーがあります')
      return
    }
    const changes = grid.getChanges()
    if (changes.rows.length === 0 && (changes.added?.length ?? 0) === 0 && (changes.removed?.length ?? 0) === 0) {
      setMessage('保存する変更はありません')
      return
    }
    setSaving(true)
    setMessage('保存中…')
    try {
      await saveToServer('purchase', {
        updated: changes.rows.map(({ rowKey, columnKeys, row }) => ({ id: rowKey, columnKeys, row })),
        added: changes.added?.map(({ row }) => row) ?? [],
        removed: changes.removed?.map(({ rowKey }) => rowKey) ?? [],
      })
      grid.markChangesSaved(changes)
      setMessage(`${changes.rows.length + (changes.added?.length ?? 0)} 行を保存しました`)
    } catch (error) {
      setMessage(`保存に失敗しました: ${(error as Error).message}`)
    } finally {
      setSaving(false)
    }
  }

  const activeRowKey = useRef<string | null>(null)
  const deleteSelected = () => {
    const key = activeRowKey.current
    if (!key) return
    // グリッドの外で行を消す(trackChanges の rows: true は、外からの削除をどう数えるか?)
    setRows((prev) => prev.filter((row) => row.id !== key))
  }

  useEffect(() => {
    ;(window as unknown as Record<string, unknown>).__purchase = gridRef.current
    ;(window as unknown as Record<string, unknown>).__rowsPurchase = rows
  })

  return (
    <div className="page">
      <div className="toolbar">
        <button className="primary" onClick={save} disabled={saving}>
          保存
        </button>
        <button onClick={() => gridRef.current?.openFind()}>検索</button>
        <button onClick={() => gridRef.current?.openFind({ replace: true })}>置換</button>
        <button
          onClick={async () => {
            gridRef.current?.openFind({ query: '(株)', replace: true })
            const { replaced, skipped } = (await gridRef.current?.replaceAll('株式会社')) ?? { replaced: 0, skipped: 0 }
            setMessage(`${replaced} 件を置換、${skipped} 件は飛ばしました`)
          }}
        >
          社名を一括で直す
        </button>
        <button onClick={deleteSelected}>行を削除</button>
        <button onClick={() => gridRef.current?.focusNewRow()}>行を追加</button>
        <span className="status" data-testid="unsaved">
          未保存 {unsaved.rowCount} 行・{unsaved.cellCount} セル・追加 {unsaved.addedCount}・削除 {unsaved.removedCount}
        </span>
        <span className={message.includes('失敗') ? 'status error' : 'status'} data-testid="message">
          {message}
        </span>
      </div>
      <div className="grid-area">
        <SpreadsheetGrid
          ref={gridRef}
          rows={rows}
          onRowsChange={onRowsChange}
          columns={columns}
          rowKeyGetter={rowKeyGetter}
          createRow={createRow}
          canEditCell={canEditCell}
          newRow={{ placeholder: '品名を入力して追加' }}
          trackChanges={{ rows: true }}
          onChangesChange={(summary) => {
            track('purchase', 'onChangesChange', summary)
            setUnsaved({
              rowCount: summary.rowCount,
              cellCount: summary.cellCount,
              addedCount: summary.addedCount ?? 0,
              removedCount: summary.removedCount ?? 0,
            })
          }}
          fillHandle
          excelShortcuts
          {...findProps}
          {...copyProps}
          columnGroups={columnGroups}
          onFindChange={(state) => track('purchase', 'onFindChange', state)}
          pinnedTopRows={[target]}
          totalRow
          onActiveCellChange={(cell) => {
            activeRowKey.current = cell ? String(cell.rowKey) : null
          }}
          height="100%"
          theme={new URLSearchParams(location.search).get('theme') === 'dark' ? 'dark' : 'light'}
        />
      </div>
    </div>
  )
}
