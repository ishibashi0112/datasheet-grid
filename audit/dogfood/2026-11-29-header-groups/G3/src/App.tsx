// 受注一覧(サーバーサイド行モデル + 列のグループ)
import { useMemo, useRef, useState } from 'react'
import {
  SpreadsheetGrid,
  restoreColumnsFromState,
  type ColumnGroupOpenChangeParams,
  type GridColumn,
  type GridState,
  type ServerSideDataSource,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'
import { columnGroups, columnsForVariant, defaultColumns, type ColumnVariant } from './columns'
import {
  TOTAL_ORDERS,
  fetchOrders,
  getServerRow,
  saveOrders,
  serverLog,
  setFailMode,
  setFailReads,
  setReadDelay,
  type FailMode,
  type Order,
} from './fakeServer'

const STATE_KEY = 'g3-orders-grid-state'

const dataSource: ServerSideDataSource<Order> = {
  getRows: ({ startIndex, endIndex, query, signal }) => fetchOrders({ startIndex, endIndex, query, signal }),
  updateRows: async ({ updates }) => {
    const saved = await saveOrders(updates.map((update) => update.row))
    // 金額はサーバーが計算し直すので、確定した行を返してキャッシュへマージしてもらう
    return { rows: saved }
  },
  initialRowCount: TOTAL_ORDERS,
  blockSize: 100,
}

function readSavedState(): GridState | undefined {
  try {
    const raw = localStorage.getItem(STATE_KEY)
    return raw ? (JSON.parse(raw) as GridState) : undefined
  } catch {
    return undefined
  }
}

// テスト用に外から触れるようにしておく
declare global {
  interface Window {
    __grid?: SpreadsheetGridHandle<Order> | null
    __server?: unknown
    __events?: unknown[]
  }
}
window.__server = { serverLog, setFailMode, setFailReads, setReadDelay, getServerRow }
window.__events = []

export function App() {
  const gridRef = useRef<SpreadsheetGridHandle<Order>>(null)
  const [initialState] = useState(readSavedState)
  const [variant, setVariant] = useState<ColumnVariant>('default')
  const [columns, setColumns] = useState<GridColumn<Order>[]>(() => restoreColumnsFromState(defaultColumns, initialState))
  const [dragMotion, setDragMotion] = useState<'ghost' | 'live'>('ghost')
  const [refetch, setRefetch] = useState<'skeleton' | 'keep'>('skeleton')
  const [failMode, setFailModeState] = useState<FailMode>('random')
  const [messages, setMessages] = useState<string[]>([])

  const log = (message: string) => {
    window.__events?.push(message)
    setMessages((prev) => [message, ...prev].slice(0, 6))
  }

  const changeVariant = (next: ColumnVariant) => {
    setVariant(next)
    setColumns(columnsForVariant(next))
  }

  const groups = useMemo(() => columnGroups, [])

  return (
    <div className="app">
      <header className="toolbar">
        <h1>受注一覧</h1>
        <label>
          列のドラッグ
          <select value={dragMotion} onChange={(event) => setDragMotion(event.target.value as 'ghost' | 'live')} data-testid="drag-motion">
            <option value="ghost">ゴースト</option>
            <option value="live">ライブ</option>
          </select>
        </label>
        <label>
          取り直しの見せ方
          <select value={refetch} onChange={(event) => setRefetch(event.target.value as 'skeleton' | 'keep')} data-testid="refetch">
            <option value="skeleton">読み込み中の行</option>
            <option value="keep">前の行を薄く</option>
          </select>
        </label>
        <label>
          保存の失敗
          <select
            value={failMode}
            onChange={(event) => {
              const mode = event.target.value as FailMode
              setFailModeState(mode)
              setFailMode(mode)
            }}
            data-testid="fail-mode"
          >
            <option value="random">10%</option>
            <option value="always">いつも</option>
            <option value="never">しない</option>
          </select>
        </label>
        <label>
          列の定義
          <select value={variant} onChange={(event) => changeVariant(event.target.value as ColumnVariant)} data-testid="variant">
            <option value="default">標準</option>
            <option value="addColumn">列を足す</option>
            <option value="removeColumn">電話を消す</option>
            <option value="renameKey">単価のキーを変える</option>
          </select>
        </label>
        <button type="button" onClick={() => gridRef.current?.refreshServerSide()} data-testid="refresh">
          再読み込み
        </button>
        <button
          type="button"
          data-testid="save-state"
          onClick={() => {
            const state = gridRef.current?.getState()
            if (state) {
              localStorage.setItem(STATE_KEY, JSON.stringify(state))
              log(`状態を保存しました(閉じたグループ: ${(state.closedColumnGroups ?? []).join(', ') || 'なし'})`)
            }
          }}
        >
          表示を保存
        </button>
        <button
          type="button"
          data-testid="apply-state"
          onClick={() => {
            const saved = readSavedState()
            if (saved) {
              gridRef.current?.applyState(saved)
              log('保存した表示に戻しました')
            }
          }}
        >
          保存した表示に戻す
        </button>
        <button
          type="button"
          data-testid="clear-state"
          onClick={() => {
            localStorage.removeItem(STATE_KEY)
            log('保存した表示を消しました')
          }}
        >
          保存を消す
        </button>
      </header>
      <ul className="log" data-testid="log">
        {messages.map((message, index) => (
          <li key={index}>{message}</li>
        ))}
      </ul>
      <div className="grid-area">
        <SpreadsheetGrid<Order>
          ref={(handle) => {
            gridRef.current = handle
            window.__grid = handle
          }}
          dataSource={dataSource}
          columns={columns}
          onColumnsChange={setColumns}
          columnGroups={groups}
          columnDragMotion={dragMotion}
          serverSideRefetch={refetch}
          rowKeyGetter={(row) => row.id}
          initialState={initialState}
          height="100%"
          onColumnGroupOpenChange={(params: ColumnGroupOpenChangeParams) =>
            log(`グループ ${params.groupKey} を${params.open ? '開きました' : '閉じました'}(閉じている: ${params.closedGroups.join(', ') || 'なし'})`)
          }
          onServerSideWriteError={(error, params) =>
            log(`保存に失敗: ${error instanceof Error ? error.message : String(error)}(${params.updates.map((u) => u.rowKey).join(', ')})`)
          }
          onServerSideLoadError={(error) => log(`取得に失敗: ${error instanceof Error ? error.message : String(error)}`)}
        />
      </div>
    </div>
  )
}
