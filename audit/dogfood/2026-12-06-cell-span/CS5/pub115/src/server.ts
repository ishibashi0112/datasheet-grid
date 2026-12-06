// ブラウザの中の擬似サーバー(遅延と失敗を入れる)。
import { makeShifts, type Shift } from './data'

const params = new URLSearchParams(location.search)
const NO_FAIL = params.get('fail') === '0'
const TOTAL = Number(params.get('rows') ?? 5000)

let db: Shift[] = makeShifts(TOTAL)
let loadCount = 0
let saveCount = 0

export type SaveItem = { id: string; columnKeys: string[]; row: Shift }
export const serverLog: { type: string; at: number; payload?: unknown; ok: boolean }[] = []
;(window as any).__serverLog = serverLog

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function fetchShifts(): Promise<Shift[]> {
  loadCount++
  await wait(800)
  // 4 回に 1 回(2 回目から)失敗する
  if (!NO_FAIL && loadCount % 4 === 0) {
    serverLog.push({ type: 'load', at: Date.now(), ok: false })
    throw new Error('サーバーに接続できませんでした(擬似)')
  }
  serverLog.push({ type: 'load', at: Date.now(), ok: true })
  return db.map((r) => ({ ...r }))
}

export async function saveShifts(items: SaveItem[]): Promise<Shift[]> {
  saveCount++
  const payload = JSON.parse(JSON.stringify(items))
  await wait(500)
  if (!NO_FAIL && saveCount % 4 === 0) {
    serverLog.push({ type: 'save', at: Date.now(), payload, ok: false })
    throw new Error('保存に失敗しました(擬似)')
  }
  const byId = new Map(items.map((i) => [i.id, i]))
  db = db.map((r) => {
    const it = byId.get(r.id)
    if (!it) return r
    const next = { ...r }
    for (const k of it.columnKeys) (next as any)[k] = (it.row as any)[k]
    next.updatedBy = 'あなた'
    return next
  })
  serverLog.push({ type: 'save', at: Date.now(), payload, ok: true })
  return items.map((i) => ({ ...db.find((r) => r.id === i.id)! }))
}
