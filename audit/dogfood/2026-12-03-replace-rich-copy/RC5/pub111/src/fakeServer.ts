// ブラウザの中の擬似サーバー。保存に 600ms かかり、5 回に 1 回(と「次の保存を失敗させる」のとき)失敗する。
import type { Lending } from './data'

export type SavePayload = { id: number; columnKeys: string[]; row: Lending }[]
export type SaveLogEntry = { at: number; ok: boolean; payload: SavePayload }

const db = new Map<number, Lending>()
const log: SaveLogEntry[] = []
let calls = 0
let failNext = false

export function seedServer(rows: readonly Lending[]) {
  db.clear()
  for (const row of rows) db.set(row.id, { ...row })
}

export function setFailNext(value: boolean) {
  failNext = value
}

export async function saveLendings(payload: SavePayload): Promise<{ savedIds: number[] }> {
  calls += 1
  // 送った時点の中身を写して控える(後で書き換わっても控えは変わらない)
  const copied: SavePayload = payload.map((p) => ({ id: p.id, columnKeys: [...p.columnKeys], row: { ...p.row } }))
  await new Promise((resolve) => setTimeout(resolve, 600))
  const fail = failNext || calls % 5 === 0
  failNext = false
  log.push({ at: Date.now(), ok: !fail, payload: copied })
  if (fail) throw new Error('サーバーが混み合っています(503)')
  for (const p of copied) {
    const current = db.get(p.id)
    if (!current) continue
    const next = { ...current }
    for (const key of p.columnKeys) (next as Record<string, unknown>)[key] = (p.row as Record<string, unknown>)[key]
    db.set(p.id, next)
  }
  return { savedIds: copied.map((p) => p.id) }
}

export const serverDebug = {
  get: (id: number) => db.get(id),
  all: () => [...db.values()],
  log: () => log,
}
