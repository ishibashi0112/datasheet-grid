// ブラウザ内の擬似サーバー(遅延と失敗あり)
import { createHandovers, type Handover } from './data'

const params = new URLSearchParams(location.search)
const FAIL_RATE = params.has('fail') ? Number(params.get('fail')) : 0.1
const COUNT = params.has('count') ? Number(params.get('count')) : 20000
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
let db: Handover[] | null = null
let calls = 0

export async function fetchHandovers(): Promise<Handover[]> {
  await wait(400 + Math.random() * 400)
  calls++
  if (calls > 1 && Math.random() < FAIL_RATE) throw new Error('サーバーに接続できませんでした(503)')
  db ??= createHandovers(COUNT)
  return db.map((row) => ({ ...row }))
}

export async function saveHandovers(changed: Handover[]): Promise<void> {
  await wait(300 + Math.random() * 400)
  if (Math.random() < FAIL_RATE) throw new Error('保存に失敗しました(500)')
  db ??= createHandovers(COUNT)
  for (const row of changed) {
    const i = db.findIndex((r) => r.id === row.id)
    if (i >= 0) db[i] = { ...row }
  }
}
