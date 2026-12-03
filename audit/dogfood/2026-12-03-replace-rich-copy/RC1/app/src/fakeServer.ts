import type { Order } from './data'

export type SavePayload = { id: string; columnKeys: string[]; row: Order }

export type ServerLogEntry = {
  call: number
  at: number
  ok: boolean
  payload: SavePayload[]
}

/** ブラウザ内の擬似サーバー(遅延 600ms・5 回に 1 回失敗)。 */
export function createFakeServer(initial: readonly Order[]) {
  const db = new Map<string, Order>(initial.map((r) => [r.id, { ...r }]))
  const log: ServerLogEntry[] = []
  let calls = 0
  let forceFail: boolean | null = null

  async function saveOrders(payload: SavePayload[]): Promise<{ savedIds: string[] }> {
    calls += 1
    const call = calls
    const snapshot = payload.map((p) => ({ ...p, row: { ...p.row }, columnKeys: [...p.columnKeys] }))
    await new Promise((r) => setTimeout(r, 600))
    const fail = forceFail ?? call % 5 === 0
    forceFail = null
    log.push({ call, at: Date.now(), ok: !fail, payload: snapshot })
    if (fail) throw new Error('サーバーエラー(500): 保存できませんでした')
    for (const p of snapshot) {
      const cur = db.get(p.id)
      if (!cur) continue
      const next = { ...cur }
      for (const key of p.columnKeys) {
        ;(next as Record<string, unknown>)[key] = (p.row as Record<string, unknown>)[key]
      }
      db.set(p.id, next)
    }
    return { savedIds: snapshot.map((p) => p.id) }
  }

  return {
    saveOrders,
    log,
    db,
    setFailNext(v: boolean | null) {
      forceFail = v
    },
  }
}
