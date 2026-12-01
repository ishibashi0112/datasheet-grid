// 勘定科目表のグリッド。画面とダイアログの両方で使うので自分のコンポーネントで包む。
// React 18 では ref が props で届かないので forwardRef(ドキュメント「デザインシステムに合わせる」の例)。
import { forwardRef, useMemo } from 'react'
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
  type GridState,
  type SpreadsheetGridHandle,
  type TreeRowOpenChangeParams,
} from '@ishibashi0112/spreadsheet-grid'
import { TAX_CATEGORIES, type Account } from './data'
import { MemoEditor } from './MemoEditor'

export type Combo = 'none' | 'rowGroup' | 'labelRow' | 'rowDrag' | 'detailRow'

const yen = numberFormatter({ maximumFractionDigits: 0 })

const urlParams = new URLSearchParams(location.search)
const pinName = urlParams.get('pinname') === '1'
export const treeColumn = urlParams.get('treecol') ?? 'name'

function buildColumns(combo: Combo): GridColumn<Account>[] {
  return [
    { key: 'code', title: 'コード', width: 110, pinned: 'left', editable: false, filterType: 'text' },
    { key: 'name', title: '科目名', width: 280, editable: true, filterType: 'text', ...(pinName ? { pinned: 'left' as const } : {}) },
    {
      key: 'debit',
      title: '借方',
      width: 140,
      align: 'right',
      editable: true,
      editor: { type: 'number', min: 0 },
      valueFormatter: yen,
      aggFunc: 'sum',
      filterType: 'number',
    },
    {
      key: 'credit',
      title: '貸方',
      width: 140,
      align: 'right',
      editable: true,
      editor: { type: 'number', min: 0 },
      valueFormatter: yen,
      aggFunc: 'sum',
      filterType: 'number',
    },
    {
      key: 'balance',
      title: '残高(借方−貸方)',
      width: 160,
      align: 'right',
      editable: false,
      getValue: (row) => (row.debit ?? 0) - (row.credit ?? 0),
      valueFormatter: yen,
      aggFunc: 'sum',
    },
    {
      key: 'tax',
      title: '税区分',
      width: 160,
      editable: true,
      editor: { type: 'select', options: TAX_CATEGORIES.map((value) => ({ value, label: value })) },
      filterType: 'set',
      ...(combo === 'rowGroup' ? { rowGroup: true } : {}),
    },
    {
      key: 'memo',
      title: '備考',
      width: 220,
      editable: true,
      editor: { type: 'custom', render: (ctx) => <MemoEditor ctx={ctx} /> },
    },
  ]
}

export type AccountGridProps = {
  rows: Account[]
  onRowsChange: (rows: Account[]) => void
  storageKey: string
  ariaLabel: string
  combo?: Combo
  defaultOpenDepth?: number | 'all'
  height?: number | string
  onTreeRowOpenChange?: (params: TreeRowOpenChangeParams) => void
  className?: string
}

function loadState(key: string): GridState | undefined {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as GridState) : undefined
  } catch {
    return undefined
  }
}

export const AccountGrid = forwardRef<SpreadsheetGridHandle<Account>, AccountGridProps>(function AccountGrid(
  { rows, onRowsChange, storageKey, ariaLabel, combo = 'none', defaultOpenDepth = 2, height = '100%', onTreeRowOpenChange, className },
  ref,
) {
  const columns = useMemo(() => buildColumns(combo), [combo])
  // initialState は最初の 1 回だけ使われる(useMemo で 1 回だけ読む)
  const initialState = useMemo(() => loadState(storageKey), [storageKey])

  return (
    <SpreadsheetGrid
      ref={ref}
      className={className}
      ariaLabel={ariaLabel}
      rows={rows}
      onRowsChange={onRowsChange}
      columns={columns}
      rowKeyGetter={(row) => row.id}
      treeData={{ getParentKey: (row) => row.parentId, column: treeColumn, defaultOpenDepth }}
      onTreeRowOpenChange={onTreeRowOpenChange}
      initialState={initialState}
      onStateChange={(state) => {
        ;(window as unknown as { __stateLog?: number[] }).__stateLog?.push(state.closedTreeRows?.length ?? -1)
        try {
          localStorage.setItem(storageKey, JSON.stringify(state))
        } catch {
          // 保存できなくても動く
        }
      }}
      height={height}
      totalRow={{ label: '合計' }}
      find
      fillHandle
      enableRowDrag={combo === 'rowDrag'}
      labelRow={
        combo === 'labelRow'
          ? { isLabelRow: (row: Account) => row.level === '大区分', getLabel: (row: Account) => `${row.code} ${row.name}` }
          : undefined
      }
      detailRow={
        combo === 'detailRow'
          ? {
              render: ({ row }) => (
                <div style={{ padding: 8 }}>
                  {row.code} {row.name} の明細(仕訳 {row.code.length * 3} 件)
                </div>
              ),
              height: 80,
            }
          : undefined
      }
    />
  )
})
