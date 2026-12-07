// ブラウザ内の擬似サーバー。query を受け取り、絞って並べた行を遅延つきで返す。
import type { ServerSideQuery } from '@ishibashi0112/spreadsheet-grid'
import { createItems, type Item } from './data'
import { applyQuery } from './matchFilter'
import { log } from './log'

const ALL = createItems(20_000, 777)
let callIndex = 0
let failNext = false
export const failNextRequest = () => {
  failNext = true
}

let cacheKey = ''
let cacheRows: Item[] = []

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

export async function fetchItems(params: { startIndex: number; endIndex: number; query: ServerSideQuery; signal?: AbortSignal }) {
  const n = ++callIndex
  log('query', { n, startIndex: params.startIndex, endIndex: params.endIndex, query: params.query })
  await delay(300 + ((n * 137) % 300), params.signal)
  if (failNext) {
    failNext = false
    log('queryFail', { n })
    throw new Error('サーバーが混み合っています')
  }
  const key = JSON.stringify(params.query)
  if (key !== cacheKey) {
    cacheKey = key
    cacheRows = applyQuery(ALL, params.query)
  }
  return { rows: cacheRows.slice(params.startIndex, params.endIndex), totalRowCount: cacheRows.length }
}

export async function saveItems(rows: Item[]) {
  await delay(400)
  for (const row of rows) {
    const index = ALL.findIndex((r) => r.id === row.id)
    if (index >= 0) ALL[index] = row
  }
  cacheKey = ''
}
