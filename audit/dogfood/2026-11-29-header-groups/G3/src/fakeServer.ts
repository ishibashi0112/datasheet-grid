// 擬似サーバー。ブラウザの中に 100,000 件の受注を持ち、300〜800ms の遅延で返す。
//   書き戻しは既定で 10% の確率で失敗する(画面の切り替えで「常に」「しない」にもできる)。
import type { ColumnFilterValue, ServerSideQuery } from '@ishibashi0112/spreadsheet-grid'

export type Order = {
  id: number
  code: string
  company: string
  contact: string
  phone: string
  address: string
  deliveryDate: string
  status: string
  qty: number
  unitPrice: number
  amount: number
  memo: string
}

export const TOTAL_ORDERS = 100_000
export const STATUSES = ['受付', '手配中', '出荷済', '配達完了', '保留']
const COMPANIES = ['山田商事', '鈴木物産', '佐藤工業', '田中電機', '高橋製作所', '伊藤商店', '渡辺興業', '中村流通', '小林食品', '加藤建材']
const FAMILY = ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村', '小林', '加藤']
const GIVEN = ['太郎', '花子', '一郎', '美咲', '健', '陽子', '大輔', '由美']
const PREFS = ['東京都千代田区', '大阪府大阪市北区', '愛知県名古屋市中区', '福岡県福岡市博多区', '北海道札幌市中央区', '宮城県仙台市青葉区']
const MEMOS = ['', '', '', '午前指定', '要電話連絡', '置き配可', '請求書同封', '']

function createRandom(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const random = createRandom(20261129)
const pick = <T,>(values: readonly T[]): T => values[Math.floor(random() * values.length)]

const orders: Order[] = Array.from({ length: TOTAL_ORDERS }, (_, index) => {
  const qty = 1 + Math.floor(random() * 120)
  const unitPrice = (1 + Math.floor(random() * 500)) * 100
  const month = 1 + Math.floor(random() * 12)
  const day = 1 + Math.floor(random() * 28)
  return {
    id: index + 1,
    code: `SO-${String(index + 1).padStart(6, '0')}`,
    company: pick(COMPANIES),
    contact: `${pick(FAMILY)} ${pick(GIVEN)}`,
    phone: `0${1 + Math.floor(random() * 9)}-${String(1000 + Math.floor(random() * 9000))}-${String(1000 + Math.floor(random() * 9000))}`,
    address: `${pick(PREFS)}${1 + Math.floor(random() * 9)}-${1 + Math.floor(random() * 20)}`,
    deliveryDate: `2026-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    status: pick(STATUSES),
    qty,
    unitPrice,
    amount: qty * unitPrice,
    memo: pick(MEMOS),
  }
})

// 通信の記録(テストと画面の「最後の問い合わせ」用)
export type ServerLogEntry = { at: number; kind: 'getRows' | 'updateRows'; detail: unknown }
export const serverLog: ServerLogEntry[] = []

const randomDelay = () => 300 + Math.floor(Math.random() * 500)

const delay = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason)
      return
    }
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

function matchFilter(value: unknown, filter: ColumnFilterValue): boolean {
  switch (filter.kind) {
    case 'text':
    case 'date':
      return String(value ?? '').toLowerCase().includes(filter.value.toLowerCase())
    case 'set': {
      const hit = filter.values.includes(String(value ?? ''))
      return filter.mode === 'exclude' ? !hit : hit
    }
    case 'number': {
      const parsed = filter.parsed
      if (parsed === null) return String(value ?? '').includes(filter.raw)
      if (parsed.mode === 'blank' || parsed.mode === 'notBlank') {
        return (value === null || value === undefined || value === '') === (parsed.mode === 'blank')
      }
      if (value === null || value === undefined || value === '') return false
      const num = Number(value)
      if (parsed.mode === 'range') return num >= parsed.min && num <= parsed.max
      switch (parsed.operator) {
        case '>':
          return num > parsed.value
        case '>=':
          return num >= parsed.value
        case '<':
          return num < parsed.value
        case '<=':
          return num <= parsed.value
        case '=':
          return num === parsed.value
        case '!=':
          return num !== parsed.value
      }
      return true
    }
    default:
      return true
  }
}

const collator = new Intl.Collator('ja')

function applyQuery(query: ServerSideQuery): Order[] {
  let result = orders
  const globalText = query.globalText?.toLowerCase()
  if (globalText) {
    result = result.filter((order) => Object.values(order).some((value) => String(value).toLowerCase().includes(globalText)))
  }
  for (const [key, filter] of Object.entries(query.columnFilters ?? {})) {
    result = result.filter((order) => matchFilter(order[key as keyof Order], filter))
  }
  const sort = query.sort ?? []
  if (sort.length > 0) {
    result = [...result].sort((a, b) => {
      for (const { columnKey, direction } of sort) {
        const av = a[columnKey as keyof Order]
        const bv = b[columnKey as keyof Order]
        const diff = typeof av === 'number' && typeof bv === 'number' ? av - bv : collator.compare(String(av ?? ''), String(bv ?? ''))
        if (diff !== 0) return direction === 'desc' ? -diff : diff
      }
      return 0
    })
  }
  return result
}

let lastQueryKey: string | null = null
let lastResult: Order[] = []
let failReads = false

export function setFailReads(value: boolean) {
  failReads = value
}

export async function fetchOrders(params: {
  startIndex: number
  endIndex: number
  query: ServerSideQuery
  signal: AbortSignal
}): Promise<{ rows: Order[]; totalRowCount: number }> {
  serverLog.push({ at: Date.now(), kind: 'getRows', detail: { startIndex: params.startIndex, endIndex: params.endIndex, query: params.query } })
  await delay(readDelayOverride ?? randomDelay(), params.signal)
  if (failReads) throw new Error('取得に失敗しました(擬似サーバー)')
  const queryKey = JSON.stringify(params.query)
  if (queryKey !== lastQueryKey) {
    lastResult = applyQuery(params.query)
    lastQueryKey = queryKey
  }
  // 返す行は複製(グリッドのキャッシュとサーバーの正本を分ける)
  return {
    rows: lastResult.slice(params.startIndex, params.endIndex).map((row) => ({ ...row })),
    totalRowCount: lastResult.length,
  }
}

let readDelayOverride: number | null = null
export function setReadDelay(ms: number | null) {
  readDelayOverride = ms
}

export type FailMode = 'random' | 'always' | 'never'
let failMode: FailMode = 'random'
export function setFailMode(mode: FailMode) {
  failMode = mode
}

// 書き戻し。金額はサーバーが計算し直して返す(正規化した行)。
export async function saveOrders(rows: Order[]): Promise<Order[]> {
  serverLog.push({ at: Date.now(), kind: 'updateRows', detail: rows.map((row) => ({ id: row.id, qty: row.qty, unitPrice: row.unitPrice, status: row.status, memo: row.memo })) })
  await delay(randomDelay())
  const fail = failMode === 'always' || (failMode === 'random' && Math.random() < 0.1)
  if (fail) throw new Error('保存に失敗しました(擬似サーバー)')
  const saved: Order[] = []
  for (const row of rows) {
    const qty = Number(row.qty) || 0
    const unitPrice = Number(row.unitPrice) || 0
    const next = { ...row, qty, unitPrice, amount: qty * unitPrice }
    orders[row.id - 1] = next
    saved.push({ ...next })
  }
  lastQueryKey = null
  return saved
}

export function getServerRow(id: number): Order | undefined {
  const row = orders[id - 1]
  return row ? { ...row } : undefined
}
