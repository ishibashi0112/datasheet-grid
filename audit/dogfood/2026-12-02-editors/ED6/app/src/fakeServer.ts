// ブラウザの中の擬似サーバー(遅延と失敗を入れる)
import type { ColumnFilterValue, ServerSideQuery } from '@ishibashi0112/spreadsheet-grid'
import { createOrders, type WorkOrder } from './data'

export type LogEntry = { type: string; at: number; payload: unknown }

declare global {
  interface Window {
    __log: LogEntry[]
    __server: { failNextSave: boolean; failEvery: number; readDelay: number; saveDelay: number; saves: number }
  }
}

window.__log = window.__log ?? []
window.__server = window.__server ?? { failNextSave: false, failEvery: 0, readDelay: 150, saveDelay: 300, saves: 0 }

export function log(type: string, payload: unknown) {
  // 値の形を見たいので、構造を写して控える(後から書き換えられても残る)
  window.__log.push({ type, at: Date.now(), payload: JSON.parse(JSON.stringify(payload ?? null)) })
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

function shouldFail() {
  const s = window.__server
  s.saves += 1
  if (s.failNextSave) {
    s.failNextSave = false
    return true
  }
  return s.failEvery > 0 && s.saves % s.failEvery === 0
}

// ---- clientSide の表の保存 API ----
export async function saveOrders(body: unknown): Promise<void> {
  log('save:request', body)
  await delay(window.__server.saveDelay)
  if (shouldFail()) {
    log('save:failed', null)
    throw new Error('保存に失敗しました(擬似サーバー)')
  }
  log('save:ok', null)
}

// ---- serverSide の表 ----
const serverRows: WorkOrder[] = createOrders(20_000, 99)

function matchFilter(value: unknown, filter: ColumnFilterValue): boolean {
  switch (filter.kind) {
    case 'text':
      return String(value ?? '').toLowerCase().includes(filter.value.toLowerCase())
    case 'set': {
      const list = Array.isArray(value) ? value.map(String) : [String(value ?? '')]
      const hit = list.some((v) => filter.values.includes(v))
      return filter.mode === 'exclude' ? !hit : hit
    }
    default:
      return true
  }
}

function applyQuery(query: ServerSideQuery): WorkOrder[] {
  let result = serverRows
  const globalText = query.globalText?.toLowerCase()
  if (globalText) {
    result = result.filter((row) => Object.values(row).some((v) => String(v).toLowerCase().includes(globalText)))
  }
  for (const [key, filter] of Object.entries(query.columnFilters ?? {})) {
    result = result.filter((row) => matchFilter(row[key as keyof WorkOrder], filter))
  }
  const sort = query.sort ?? []
  if (sort.length > 0) {
    result = [...result].sort((a, b) => {
      for (const { columnKey, direction } of sort) {
        const av = a[columnKey as keyof WorkOrder]
        const bv = b[columnKey as keyof WorkOrder]
        const diff = typeof av === 'number' && typeof bv === 'number' ? av - bv : String(av ?? '').localeCompare(String(bv ?? ''), 'ja')
        if (diff !== 0) return direction === 'asc' ? diff : -diff
      }
      return 0
    })
  }
  return result
}

export async function getServerRows(params: { startIndex: number; endIndex: number; query: ServerSideQuery; signal: AbortSignal }) {
  await delay(window.__server.readDelay, params.signal)
  const result = applyQuery(params.query)
  return { rows: result.slice(params.startIndex, params.endIndex).map((row) => ({ ...row })), totalRowCount: result.length }
}

export async function updateServerRows(updates: { rowKey: unknown; changes: { columnKey: string; newValue: unknown }[] }[]) {
  log('updateRows', updates)
  await delay(window.__server.saveDelay)
  if (shouldFail()) {
    log('updateRows:failed', null)
    throw new Error('保存に失敗しました(擬似サーバー)')
  }
  for (const update of updates) {
    const row = serverRows.find((r) => r.id === update.rowKey)
    if (!row) continue
    for (const change of update.changes) {
      ;(row as Record<string, unknown>)[change.columnKey] = change.newValue
    }
  }
  log('updateRows:ok', null)
}
