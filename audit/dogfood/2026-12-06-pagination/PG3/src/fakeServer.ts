// ブラウザの中の擬似サーバー。遅延と失敗を入れる。
import { createProduct, createProducts, rng, type Product } from './data'

const params = new URLSearchParams(location.search)
const ROW_COUNT = Number(params.get('rows') ?? 100_000)
// 失敗の割合(?fail=0 で失敗しない)
const FAIL_RATE = Number(params.get('fail') ?? 0.2)
const LOAD_DELAY = Number(params.get('delay') ?? 1200)

let store: Product[] = createProducts(ROW_COUNT)
let version = 1

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export type SavePayload = {
  insert: Product[]
  update: Product[]
  delete: (string | number)[]
}

declare global {
  interface Window {
    __server: {
      sent: SavePayload[]
      results: ('ok' | 'error')[]
      store: () => Product[]
      forceFail: boolean | null
    }
  }
}

window.__server = {
  sent: [],
  results: [],
  store: () => store,
  forceFail: null,
}

function shouldFail() {
  if (window.__server.forceFail !== null) return window.__server.forceFail
  return Math.random() < FAIL_RATE
}

export async function fetchProducts(): Promise<{ rows: Product[]; version: number }> {
  await sleep(LOAD_DELAY)
  return { rows: store.slice(), version }
}

// 仕入先から届いた新しい価格表の取り込み(数千のセルが変わる版)
export async function fetchImport(): Promise<Product[]> {
  await sleep(800)
  const r = rng(7)
  const next = store.slice()
  // 3,000 件の売価を改定
  for (let n = 0; n < 3000; n += 1) {
    const i = Math.floor(r() * next.length)
    const row = next[i]!
    next[i] = { ...row, price: Math.round((row.price * 1.05) / 10) * 10 }
  }
  // 1,200 件の在庫を更新
  for (let n = 0; n < 1200; n += 1) {
    const i = Math.floor(r() * next.length)
    const row = next[i]!
    next[i] = { ...row, stock: Math.floor(r() * 500) }
  }
  // 200 件を販売終了
  for (let n = 0; n < 200; n += 1) {
    const i = Math.floor(r() * next.length)
    const row = next[i]!
    next[i] = { ...row, status: '販売終了' }
  }
  // 20 件の廃番(行が消える)
  const removed = new Set<number>()
  for (let n = 0; n < 20; n += 1) removed.add(Math.floor(r() * next.length))
  const kept = next.filter((_, i) => !removed.has(i))
  // 30 件の新商品(末尾)
  const maxId = store.reduce((m, row) => Math.max(m, row.id), 0)
  for (let n = 1; n <= 30; n += 1) kept.push({ ...createProduct(maxId + n, r), note: '新商品' })
  return kept
}

export async function saveProducts(payload: SavePayload): Promise<void> {
  window.__server.sent.push(payload)
  await sleep(600)
  if (shouldFail()) {
    window.__server.results.push('error')
    throw new Error('サーバーエラー(503): しばらくしてからもう一度お試しください')
  }
  const byId = new Map(store.map((row) => [row.id, row]))
  for (const row of payload.update) byId.set(row.id, row)
  for (const row of payload.insert) byId.set(row.id, row)
  for (const key of payload.delete) byId.delete(Number(key))
  store = [...byId.values()]
  version += 1
  window.__server.results.push('ok')
}
