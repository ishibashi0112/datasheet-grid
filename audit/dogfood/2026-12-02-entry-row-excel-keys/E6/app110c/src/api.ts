// ブラウザの中の擬似サーバー(遅延と失敗を入れる)
import { createOrders, createStocks, type Order, type Stock } from './data'
import { log } from './debugLog'

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export const serverConfig = { saveDelay: 700, failNextSave: false, ssrmDelay: 150, failSsrmWrite: false }

let orderSeq = 2026300

/** サーバーにある受注(保存で書き換わる) */
let serverOrders: Order[] = createOrders(300)
export const getServerOrders = () => serverOrders

/** 最新の受注を取り直す(ほかの人の更新として o-50 の状態を変えておく) */
export const fetchOrders = async (): Promise<Order[]> => {
  await sleep(300)
  serverOrders = serverOrders.map((r) => (r.id === 'o-50' ? { ...r, status: r.status === '保留' ? '受付' : '保留' } : r))
  log('api.fetchOrders', { count: serverOrders.length })
  return serverOrders.map((r) => ({ ...r }))
}

export type SavePayload = { insert: Order[]; update: { id: string; columnKeys: string[]; row: Order }[]; delete: string[] }

/** 受注の保存。新しい行には受注番号を採番して返す。 */
export const saveOrders = async (payload: SavePayload): Promise<{ inserted: Order[]; updated: Order[] }> => {
  log('api.saveOrders', { insert: payload.insert.map((r) => r.id), update: payload.update.map((u) => `${u.id}:${u.columnKeys.join('+')}`), delete: payload.delete })
  await sleep(serverConfig.saveDelay)
  if (serverConfig.failNextSave) {
    serverConfig.failNextSave = false
    log('api.saveOrders.failed', null)
    throw new Error('サーバーエラー(擬似)')
  }
  const inserted = payload.insert.map((row) => ({ ...row, orderNo: `J${++orderSeq}`, note: row.note.trim() }))
  const updated = payload.update.map(({ row }) => ({ ...row, note: row.note.trim() }))
  const deleted = new Set(payload.delete)
  const byId = new Map([...inserted, ...updated].map((r) => [r.id, r]))
  serverOrders = [...serverOrders.filter((r) => !deleted.has(r.id)).map((r) => byId.get(r.id) ?? r), ...inserted]
  log('api.saveOrders.ok', { inserted: inserted.map((r) => `${r.id}=${r.orderNo}`) })
  return { inserted, updated }
}

// ---------- SSRM ----------
const stocks: Stock[] = createStocks(5000)

type Query = {
  globalText?: string
  sort?: { columnKey: string; direction: 'asc' | 'desc' }[]
}

export const fetchStocks = async ({ startIndex, endIndex, query, signal }: { startIndex: number; endIndex: number; query: Query; signal: AbortSignal }) => {
  await sleep(serverConfig.ssrmDelay)
  if (signal.aborted) throw new DOMException('aborted', 'AbortError')
  let list = stocks
  const text = query.globalText?.trim()
  if (text) list = list.filter((s) => `${s.code} ${s.name} ${s.warehouse} ${s.status}`.includes(text))
  const sort = query.sort?.[0]
  if (sort) {
    const key = sort.columnKey as keyof Stock
    const dir = sort.direction === 'asc' ? 1 : -1
    list = [...list].sort((a, b) => (a[key] < b[key] ? -dir : a[key] > b[key] ? dir : 0))
  }
  return { rows: list.slice(startIndex, endIndex).map((s) => ({ ...s })), totalRowCount: list.length }
}

export const patchStocks = async (updates: { rowKey: string | number; changes: Partial<Stock> }[]) => {
  log('api.patchStocks', updates.map((u) => `${u.rowKey}:${Object.keys(u.changes).join('+')}`))
  await sleep(300)
  if (serverConfig.failSsrmWrite) throw new Error('保存に失敗(擬似)')
  for (const u of updates) {
    const target = stocks.find((s) => s.id === u.rowKey)
    if (target) Object.assign(target, u.changes)
  }
}
