// ブラウザの中の擬似サーバー。遅延と失敗を入れる。
import type { Product } from './data'

export type SavePayload = { insert: Product[]; update: Product[]; delete: string[] }
export type SaveLog = { at: number; ok: boolean; insert: number; update: number; delete: number; error?: string }

export const createFakeServer = (initial: readonly Product[]) => {
  const table = new Map<string, Product>()
  for (const row of initial) table.set(row.code, { ...row })
  const log: SaveLog[] = []
  let failNext = false
  let failRate = 0.2
  let delay = 800
  const payloads: SavePayload[] = []

  return {
    setFailNext: (value: boolean) => {
      failNext = value
    },
    setFailRate: (value: number) => {
      failRate = value
    },
    setDelay: (value: number) => {
      delay = value
    },
    log,
    payloads,
    size: () => table.size,
    get: (code: string) => table.get(code),
    snapshot: () => table,
    save: async (payload: SavePayload): Promise<void> => {
      // 送った中身は JSON にして控える(後で書き換えられても影響しない)
      const copy = JSON.parse(JSON.stringify(payload)) as SavePayload
      payloads.push(copy)
      await new Promise((resolve) => setTimeout(resolve, delay))
      const fail = failNext || Math.random() < failRate
      failNext = false
      if (fail) {
        log.push({ at: Date.now(), ok: false, insert: copy.insert.length, update: copy.update.length, delete: copy.delete.length, error: '503 Service Unavailable' })
        throw new Error('サーバーが混み合っています(503)')
      }
      for (const code of copy.delete) table.delete(code)
      for (const row of copy.update) {
        if (!table.has(row.code)) throw new Error(`更新する行がありません: ${row.code}`)
        table.set(row.code, row)
      }
      for (const row of copy.insert) {
        if (table.has(row.code)) throw new Error(`同じ品番があります: ${row.code}`)
        table.set(row.code, row)
      }
      log.push({ at: Date.now(), ok: true, insert: copy.insert.length, update: copy.update.length, delete: copy.delete.length })
    },
  }
}

export type FakeServer = ReturnType<typeof createFakeServer>
