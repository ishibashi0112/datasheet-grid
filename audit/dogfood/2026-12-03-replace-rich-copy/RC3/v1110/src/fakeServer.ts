// ブラウザの中の擬似サーバー。保存は 800ms 待ち、5 回に 1 回失敗する(window.__failNext で決め打ちもできる)。
import type { Product } from './data'

export type SavePayload = { id: number; columnKeys: string[]; row: Product }[]

const serverRows = new Map<number, Product>()
const log: { at: number; ok: boolean; payload: SavePayload }[] = []
let calls = 0

declare global {
  interface Window {
    __failNext?: boolean | undefined
    __serverLog?: typeof log
    __serverRows?: typeof serverRows
  }
}
window.__serverLog = log
window.__serverRows = serverRows

export function seedServer(rows: readonly Product[]) {
  serverRows.clear()
  for (const row of rows) serverRows.set(row.id, row)
}

export async function saveProducts(payload: SavePayload): Promise<void> {
  calls += 1
  const fail = window.__failNext ?? calls % 5 === 0
  window.__failNext = undefined
  await new Promise((resolve) => setTimeout(resolve, 800))
  log.push({ at: Date.now(), ok: !fail, payload: structuredClone(payload) })
  if (fail) throw new Error('サーバーが混み合っています(擬似エラー)')
  for (const item of payload) {
    const current = serverRows.get(item.id)
    if (!current) throw new Error(`行 ${item.id} がありません`)
    const next = { ...current }
    for (const key of item.columnKeys) {
      ;(next as Record<string, unknown>)[key] = (item.row as Record<string, unknown>)[key]
    }
    serverRows.set(item.id, next)
  }
}
