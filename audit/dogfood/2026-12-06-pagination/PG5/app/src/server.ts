// ブラウザの中の擬似サーバー(遅延と失敗あり)。URL の ?delay=ms&fail=0.2&savefail=0.2 で変えられる。
import { createReservations, type Reservation } from './data'

const params = new URLSearchParams(location.search)
const DELAY = Number(params.get('delay') ?? 1200)
const FAIL = Number(params.get('fail') ?? 0)
const SAVE_FAIL = Number(params.get('savefail') ?? 0.2)

const db = new Map<number, Reservation>(createReservations(3000).map((r) => [r.id, r]))

export type ServerLogEntry = { kind: 'fetch' | 'save'; at: number; ok: boolean; detail: unknown }
export const serverLog: ServerLogEntry[] = []

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export async function fetchReservations(shop: string | null): Promise<Reservation[]> {
  await sleep(DELAY * (0.7 + Math.random() * 0.6))
  if (Math.random() < FAIL) {
    serverLog.push({ kind: 'fetch', at: Date.now(), ok: false, detail: { shop } })
    throw new Error('予約を読み込めませんでした(サーバーの混雑)')
  }
  const rows = [...db.values()]
    .filter((r) => shop === null || r.shop === shop)
    .sort((a, b) => (a.date + a.slot).localeCompare(b.date + b.slot) || a.id - b.id)
    .map((r) => ({ ...r }))
  serverLog.push({ kind: 'fetch', at: Date.now(), ok: true, detail: { shop, count: rows.length } })
  return rows
}

export type SaveRequest = { id: number; changes: Partial<Reservation> }[]

export async function saveReservations(request: SaveRequest): Promise<Reservation[]> {
  await sleep(600)
  if (Math.random() < SAVE_FAIL) {
    serverLog.push({ kind: 'save', at: Date.now(), ok: false, detail: request })
    throw new Error('保存に失敗しました。もう一度保存してください')
  }
  const saved: Reservation[] = []
  for (const item of request) {
    const current = db.get(item.id)
    if (!current) continue
    const next = { ...current, ...item.changes }
    db.set(item.id, next)
    saved.push({ ...next })
  }
  serverLog.push({ kind: 'save', at: Date.now(), ok: true, detail: request })
  return saved
}

export function peekServerRow(id: number) {
  const row = db.get(id)
  return row ? { ...row } : undefined
}
