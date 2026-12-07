// ブラウザ内の擬似サーバー(遅延と失敗あり)
import { generateTxns, type Txn } from './data'

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

let db: Txn[] | null = null

export async function fetchLedger(count: number): Promise<Txn[]> {
  await sleep(600 + Math.random() * 600)
  if (!db || db.length !== count) db = generateTxns(count)
  return db.slice()
}

export class SaveError extends Error {}

/** 変更した行を保存する。5 回に 1 回くらい失敗 */
export async function saveRows(rows: readonly Txn[]): Promise<void> {
  await sleep(400 + Math.random() * 500)
  const forceFail = (window as unknown as { __forceSaveFail?: boolean }).__forceSaveFail
  if (forceFail ?? Math.random() < 0.2) throw new SaveError('サーバーで保存できませんでした(503)')
  if (!db) return
  const byId = new Map(rows.map((r) => [r.id, r]))
  db = db.map((r) => byId.get(r.id) ?? r)
}
