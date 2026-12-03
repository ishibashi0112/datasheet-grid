// ブラウザの中の擬似サーバー。遅延と失敗を入れる。
import type { ServerSideQuery } from '@ishibashi0112/spreadsheet-grid'

export type SaveLog = { at: number; ok: boolean; payload: unknown }

declare global {
  interface Window {
    __serverLog?: SaveLog[]
    __failNextSave?: boolean
  }
}

const delay = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms)
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer)
        reject(signal.reason)
      },
      { once: true },
    )
  })

let saveCount = 0

// 4 回に 1 回失敗する(window.__failNextSave で次の 1 回を必ず失敗にできる)
export async function saveToServer(kind: string, payload: unknown): Promise<void> {
  await delay(600)
  saveCount++
  const fail = window.__failNextSave === true || saveCount % 4 === 0
  window.__failNextSave = false
  ;(window.__serverLog ??= []).push({ at: Date.now(), ok: !fail, payload: JSON.parse(JSON.stringify({ kind, payload })) })
  if (fail) throw new Error('サーバーが混み合っています(擬似)')
}

// SSRM の受注
export type Order = { id: number; code: string; customer: string; status: string; qty: number; memo: string }

const CUSTOMERS = ['(株)東京商事', '大阪物産(株)', '名古屋工業', '福岡システム(株)']
const STATUSES = ['受注', '出荷準備', '出荷済']
export const ORDER_STATUSES = STATUSES

const orders: Order[] = Array.from({ length: 10_000 }, (_, i) => ({
  id: i + 1,
  code: `ORD-${String(i + 1).padStart(5, '0')}`,
  customer: CUSTOMERS[i % CUSTOMERS.length],
  status: STATUSES[(i * 7) % STATUSES.length],
  qty: 1 + ((i * 13) % 97),
  memo: i % 5 === 0 ? '東京倉庫から出荷' : '',
}))

function applyQuery(query: ServerSideQuery): Order[] {
  let result = orders
  const text = query.globalText?.toLowerCase()
  if (text) result = result.filter((o) => Object.values(o).some((v) => String(v).toLowerCase().includes(text)))
  const sort = query.sort ?? []
  if (sort.length > 0) {
    result = [...result].sort((a, b) => {
      for (const { columnKey, direction } of sort) {
        const av = a[columnKey as keyof Order]
        const bv = b[columnKey as keyof Order]
        const diff = typeof av === 'number' && typeof bv === 'number' ? av - bv : String(av).localeCompare(String(bv), 'ja')
        if (diff !== 0) return direction === 'desc' ? -diff : diff
      }
      return 0
    })
  }
  return result
}

export async function fetchOrders(params: { startIndex: number; endIndex: number; query: ServerSideQuery; signal: AbortSignal }) {
  await delay(300, params.signal)
  const result = applyQuery(params.query)
  return { rows: result.slice(params.startIndex, params.endIndex), totalRowCount: result.length }
}

export async function saveOrders(rows: Order[]) {
  await saveToServer('orders', rows)
  for (const row of rows) orders[row.id - 1] = row
}
