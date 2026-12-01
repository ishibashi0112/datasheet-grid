// 購買システムの API の代わり(ブラウザの中の擬似サーバー)。
//   発注明細 50,000 件・仕入先・品目・倉庫を持ち、遅延と失敗を付けて返す。
//   実アプリではここが fetch になり、query を WHERE / ORDER BY、startIndex / endIndex を OFFSET / LIMIT に読み替える。
import type { ColumnFilterValue, ServerSideQuery } from '@ishibashi0112/spreadsheet-grid'

export type PurchaseOrder = {
  id: number
  poNumber: string
  supplierId: string
  supplierName: string
  paymentTerms: string
  currency: string
  itemCode: string
  itemName: string
  warehouse: string
  status: string
  approvedAt: string
  qty: number | null
  unitPrice: number | null
  orderedAt: string
}

export type Supplier = {
  id: string
  name: string
  kana: string
  paymentTerms: string
  currency: string
}

export type Item = {
  code: string
  name: string
  kana: string
  supplierId: string
  price: number
}

export const TOTAL_ORDERS = 50_000

// 支払条件(マスタで許す値)。仕入先の一部は旧条件(リストに無い値)を持っている。
export const PAYMENT_TERMS = ['月末締め翌月末払い', '20日締め翌月10日払い', '15日締め当月末払い', '納品後30日', '前払い'] as const
const LEGACY_TERMS = '手形120日(旧条件)'
export const CURRENCIES = ['JPY', 'USD', 'EUR', 'CNY'] as const
export const STATUSES = ['下書き', '申請中', '承認済', '発注済', '入荷済', '取消'] as const

const PLACES: [string, string][] = [
  ['東京', 'とうきょう'], ['大阪', 'おおさか'], ['名古屋', 'なごや'], ['横浜', 'よこはま'], ['札幌', 'さっぽろ'],
  ['福岡', 'ふくおか'], ['広島', 'ひろしま'], ['仙台', 'せんだい'], ['神戸', 'こうべ'], ['京都', 'きょうと'],
  ['千葉', 'ちば'], ['埼玉', 'さいたま'], ['静岡', 'しずおか'], ['新潟', 'にいがた'], ['岡山', 'おかやま'],
  ['熊本', 'くまもと'], ['金沢', 'かなざわ'], ['長野', 'ながの'], ['浜松', 'はままつ'], ['堺', 'さかい'],
]
const FAMILIES: [string, string][] = [
  ['山田', 'やまだ'], ['鈴木', 'すずき'], ['佐藤', 'さとう'], ['高橋', 'たかはし'], ['田中', 'たなか'], ['伊藤', 'いとう'],
  ['渡辺', 'わたなべ'], ['中村', 'なかむら'], ['小林', 'こばやし'], ['加藤', 'かとう'], ['吉田', 'よしだ'], ['山本', 'やまもと'],
]
const KATAKANA: [string, string][] = [
  ['アクメ', 'あくめ'], ['ニッコー', 'にっこー'], ['サンワ', 'さんわ'], ['ダイヤ', 'だいや'], ['ミドリ', 'みどり'],
  ['ヒカリ', 'ひかり'], ['アサヒ', 'あさひ'], ['ユニオン', 'ゆにおん'], ['テクノ', 'てくの'], ['グローバル', 'ぐろーばる'],
]
const WORDS: [string, string][] = [
  ['精機', 'せいき'], ['工業', 'こうぎょう'], ['商事', 'しょうじ'], ['産業', 'さんぎょう'], ['化学', 'かがく'],
  ['電機', 'でんき'], ['金属', 'きんぞく'], ['製作所', 'せいさくしょ'], ['物産', 'ぶっさん'], ['樹脂', 'じゅし'],
  ['機工', 'きこう'], ['鋼材', 'こうざい'], ['包装', 'ほうそう'], ['電子', 'でんし'], ['通商', 'つうしょう'],
]
const ITEM_KINDS: [string, string, string, number][] = [
  // 名前, 読み, 品番の頭, 基準単価
  ['六角ボルト', 'ろっかくぼると', 'BT', 12], ['六角ナット', 'ろっかくなっと', 'NT', 8], ['平ワッシャー', 'ひらわっしゃー', 'WS', 3],
  ['玉軸受', 'たまじくうけ', 'BR', 680], ['Oリング', 'おーりんぐ', 'OR', 45], ['耐圧ホース', 'たいあつほーす', 'HS', 1500],
  ['制御ケーブル', 'せいぎょけーぶる', 'CB', 320], ['圧着端子', 'あっちゃくたんし', 'TM', 6], ['ステンレス板', 'すてんれすいた', 'SP', 4200],
  ['アルミ角材', 'あるみかくざい', 'AL', 2100], ['樹脂ペレット', 'じゅしぺれっと', 'RP', 950], ['段ボール箱', 'だんぼーるばこ', 'CT', 85],
  ['ストレッチフィルム', 'すとれっちふぃるむ', 'FL', 1200], ['作業手袋', 'さぎょうてぶくろ', 'GL', 160], ['潤滑油', 'じゅんかつゆ', 'LB', 2800],
  ['防錆塗料', 'ぼうせいとりょう', 'PT', 3600], ['エポキシ接着剤', 'えぽきしせっちゃくざい', 'AD', 1900], ['結束バンド', 'けっそくばんど', 'BD', 2],
]
const SIZES = ['M4', 'M5', 'M6', 'M8', 'M10', 'M12', 'φ20', 'φ30', '1.0t', '2.0t', '3.0t', '小', '中', '大', '10m', '20m', '50m']

export const WAREHOUSES: { code: string; name: string; kana: string }[] = [
  ['WH-01', '東京第一倉庫', 'とうきょうだいいちそうこ'], ['WH-02', '東京第二倉庫', 'とうきょうだいにそうこ'],
  ['WH-03', '川崎物流センター', 'かわさきぶつりゅうせんたー'], ['WH-04', '横浜港倉庫', 'よこはまこうそうこ'],
  ['WH-05', '千葉配送センター', 'ちばはいそうせんたー'], ['WH-06', '厚木倉庫', 'あつぎそうこ'], ['WH-07', '大宮倉庫', 'おおみやそうこ'],
  ['WH-08', '名古屋中央倉庫', 'なごやちゅうおうそうこ'], ['WH-09', '小牧物流センター', 'こまきぶつりゅうせんたー'],
  ['WH-10', '大阪南港倉庫', 'おおさかなんこうそうこ'], ['WH-11', '大阪北倉庫', 'おおさかきたそうこ'], ['WH-12', '神戸倉庫', 'こうべそうこ'],
  ['WH-13', '京都倉庫', 'きょうとそうこ'], ['WH-14', '広島倉庫', 'ひろしまそうこ'], ['WH-15', '岡山倉庫', 'おかやまそうこ'],
  ['WH-16', '福岡倉庫', 'ふくおかそうこ'], ['WH-17', '北九州倉庫', 'きたきゅうしゅうそうこ'], ['WH-18', '熊本倉庫', 'くまもとそうこ'],
  ['WH-19', '仙台倉庫', 'せんだいそうこ'], ['WH-20', '札幌倉庫', 'さっぽろそうこ'], ['WH-21', '新潟倉庫', 'にいがたそうこ'],
  ['WH-22', '金沢倉庫', 'かなざわそうこ'], ['WH-23', '静岡倉庫', 'しずおかそうこ'], ['WH-24', '浜松倉庫', 'はままつそうこ'],
  ['WH-25', '長野倉庫', 'ながのそうこ'], ['WH-26', '高松倉庫', 'たかまつそうこ'], ['WH-27', '松山倉庫', 'まつやまそうこ'],
  ['WH-28', '那覇倉庫', 'なはそうこ'], ['WH-29', '返品センター', 'へんぴんせんたー'], ['WH-30', '検品待ち保管所', 'けんぴんまちほかんじょ'],
].map(([code, name, kana]) => ({ code, name, kana }))

function createRandom(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const random = createRandom(20261201)
const pick = <T,>(values: readonly T[]): T => values[Math.floor(random() * values.length)]

// ---- 仕入先(630 社)
const supplierBases: [string, string][] = []
for (const [p, pk] of PLACES) for (const [w, wk] of WORDS) supplierBases.push([p + w, pk + wk])
for (const [f, fk] of FAMILIES) for (const [w, wk] of WORDS) supplierBases.push([f + w, fk + wk])
for (const [k, kk] of KATAKANA) for (const [w, wk] of WORDS) supplierBases.push([k + w, kk + wk])

export const SUPPLIERS: Supplier[] = supplierBases.map(([name, kana], index) => ({
  id: `S-${String(index + 1).padStart(4, '0')}`,
  name: `${name}株式会社`,
  kana: `${kana}かぶしきがいしゃ`,
  paymentTerms: index % 11 === 7 ? LEGACY_TERMS : PAYMENT_TERMS[index % PAYMENT_TERMS.length],
  currency: index % 9 === 4 ? 'USD' : index % 17 === 3 ? 'EUR' : index % 23 === 5 ? 'CNY' : 'JPY',
}))
export const supplierById = new Map(SUPPLIERS.map((s) => [s.id, s]))

// ---- 品目(仕入先ごとに 20〜60 品目)
export const ITEMS_BY_SUPPLIER = new Map<string, Item[]>()
let itemSeq = 100000
for (const supplier of SUPPLIERS) {
  const count = 20 + Math.floor(random() * 41)
  const items: Item[] = []
  for (let i = 0; i < count; i++) {
    const [kind, kindKana, head, base] = pick(ITEM_KINDS)
    const size = pick(SIZES)
    itemSeq += 1
    items.push({
      code: `${head}-${itemSeq}`,
      name: `${kind} ${size}`,
      kana: kindKana,
      supplierId: supplier.id,
      price: Math.max(1, Math.round(base * (0.6 + random() * 0.9))),
    })
  }
  ITEMS_BY_SUPPLIER.set(supplier.id, items)
}

// ---- 発注明細
const pad2 = (n: number) => String(n).padStart(2, '0')
const orders: PurchaseOrder[] = Array.from({ length: TOTAL_ORDERS }, (_, index) => {
  const supplier = pick(SUPPLIERS)
  const item = pick(ITEMS_BY_SUPPLIER.get(supplier.id)!)
  const status = pick(STATUSES)
  const month = 1 + Math.floor(random() * 11)
  const day = 1 + Math.floor(random() * 28)
  return {
    id: index + 1,
    poNumber: `PO-26${String(index + 1).padStart(6, '0')}`,
    supplierId: supplier.id,
    supplierName: supplier.name,
    paymentTerms: supplier.paymentTerms,
    currency: supplier.currency,
    itemCode: item.code,
    itemName: item.name,
    warehouse: pick(WAREHOUSES).code,
    status,
    approvedAt: ['承認済', '発注済', '入荷済'].includes(status) ? `2026-${pad2(month)}-${pad2(Math.min(28, day + 1))}` : '',
    qty: 1 + Math.floor(random() * 500),
    unitPrice: item.price,
    orderedAt: `2026-${pad2(month)}-${pad2(day)}`,
  }
})

// ---- 計測と設定(開発用のパネルと E2E から見る)
type OptionCallLog = { api: 'supplier' | 'item'; query: string; supplierId?: string; startedAt: number; endedAt?: number; result?: 'ok' | 'failed' | 'aborted'; count?: number; delay: number }
export const stats = {
  supplier: { calls: 0, ok: 0, failed: 0, aborted: 0 },
  item: { calls: 0, ok: 0, failed: 0, aborted: 0 },
  optionLog: [] as OptionCallLog[],
  getRows: [] as { startIndex: number; endIndex: number; query: ServerSideQuery; at: number; result?: string }[],
  updateRows: [] as { at: number; updates: unknown; result?: 'ok' | 'failed' }[],
}
export const config = {
  readDelay: [300, 800] as [number, number],
  optionDelay: [200, 600] as [number, number],
  optionFailRate: 0.15,
  writeFailRate: 0.1,
  writeDelay: [400, 900] as [number, number],
  // E2E 用: 問い合わせの文字ごとに遅延を決める
  optionDelayFor: null as null | ((query: string) => number | undefined),
  forceOptionFail: null as null | ((query: string) => boolean),
  // 中断に応じないサーバー(古い応答が後から届く)を模擬する
  ignoreAbort: false,
  // サーバーで仕入先の名前などを引き直して返す(貼り付け・Delete の後の名前を合わせる)
  normalizeOnSave: false,
}
declare global {
  interface Window { __s2?: { stats: typeof stats; config: typeof config; orders: PurchaseOrder[] } }
}
if (typeof window !== 'undefined') window.__s2 = { stats, config, orders }

const between = ([min, max]: [number, number]) => min + Math.floor(Math.random() * (max - min + 1))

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

// ---- 検索の正規化(サーバー側の LIKE 相当。全角半角・かなを寄せる)
export const normalize = (text: string) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60))
    .replace(/\s+/g, '')

function rank<T>(list: T[], query: string, fields: (item: T) => string[], limit: number): T[] {
  const q = normalize(query)
  if (!q) return list.slice(0, limit)
  const head: T[] = []
  const middle: T[] = []
  for (const item of list) {
    const texts = fields(item).map(normalize)
    if (texts.some((t) => t.startsWith(q))) head.push(item)
    else if (texts.some((t) => t.includes(q))) middle.push(item)
    if (head.length >= limit) break
  }
  return [...head, ...middle].slice(0, limit)
}

async function optionCall<R>(api: 'supplier' | 'item', query: string, signal: AbortSignal, supplierId: string | undefined, run: () => R[]): Promise<R[]> {
  const ms = config.optionDelayFor?.(query) ?? between(config.optionDelay)
  const entry: OptionCallLog = { api, query, supplierId, startedAt: performance.now(), delay: ms }
  stats.optionLog.push(entry)
  stats[api].calls += 1
  try {
    await delay(ms, config.ignoreAbort ? undefined : signal)
  } catch (error) {
    entry.result = 'aborted'
    entry.endedAt = performance.now()
    stats[api].aborted += 1
    throw error
  }
  entry.endedAt = performance.now()
  if (config.ignoreAbort && signal.aborted) (entry as OptionCallLog & { abortedButDelivered?: boolean }).abortedButDelivered = true
  const fail = config.forceOptionFail ? config.forceOptionFail(query) : Math.random() < config.optionFailRate
  if (fail) {
    entry.result = 'failed'
    stats[api].failed += 1
    throw new Error('503 Service Unavailable(擬似)')
  }
  const result = run()
  entry.result = 'ok'
  entry.count = result.length
  stats[api].ok += 1
  return result
}

/** GET /api/suppliers?q= — 名前・読み・コードの部分一致(先頭一致を上)。最大 50 件。 */
export function searchSuppliers(query: string, signal: AbortSignal): Promise<Supplier[]> {
  return optionCall('supplier', query, signal, undefined, () => rank(SUPPLIERS, query, (s) => [s.name, s.kana, s.id], 50))
}

/** GET /api/suppliers/:id/items?q= — その仕入先の品目だけ。 */
export function searchItems(supplierId: string, query: string, signal: AbortSignal): Promise<Item[]> {
  return optionCall('item', query, signal, supplierId, () =>
    rank(ITEMS_BY_SUPPLIER.get(supplierId) ?? [], query, (i) => [i.code, i.name, i.kana], 100),
  )
}

// ---- 発注明細の取得
function matchFilter(order: PurchaseOrder, key: string, filter: ColumnFilterValue): boolean {
  const value: unknown = key === 'supplierId' ? `${order.supplierName} ${order.supplierId}` : order[key as keyof PurchaseOrder]
  switch (filter.kind) {
    case 'text':
      return normalize(String(value ?? '')).includes(normalize(filter.value))
    case 'date':
      return String(value ?? '').includes(filter.value)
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
      const num = Number(value)
      if (parsed.mode === 'range') return num >= parsed.min && num <= parsed.max
      switch (parsed.operator) {
        case '>': return num > parsed.value
        case '>=': return num >= parsed.value
        case '<': return num < parsed.value
        case '<=': return num <= parsed.value
        case '=': return num === parsed.value
        case '!=': return num !== parsed.value
      }
      return true
    }
    default:
      console.warn('[fakeServer] 未対応のフィルター', key, filter)
      return true
  }
}

const collator = new Intl.Collator('ja')
function applyQuery(query: ServerSideQuery): PurchaseOrder[] {
  let result = orders
  const globalText = query.globalText ? normalize(query.globalText) : ''
  if (globalText) {
    result = result.filter((o) => normalize(`${o.poNumber} ${o.supplierName} ${o.itemCode} ${o.itemName} ${o.status}`).includes(globalText))
  }
  for (const [key, filter] of Object.entries(query.columnFilters ?? {})) {
    result = result.filter((o) => matchFilter(o, key, filter))
  }
  const sort = query.sort ?? []
  if (sort.length > 0) {
    result = [...result].sort((a, b) => {
      for (const { columnKey, direction } of sort) {
        const k = (columnKey === 'supplierId' ? 'supplierName' : columnKey) as keyof PurchaseOrder
        const av = a[k]
        const bv = b[k]
        const diff = typeof av === 'number' && typeof bv === 'number' ? av - bv : collator.compare(String(av ?? ''), String(bv ?? ''))
        if (diff !== 0) return direction === 'desc' ? -diff : diff
      }
      return a.id - b.id
    })
  }
  return result
}

let lastQueryKey: string | null = null
let lastResult: PurchaseOrder[] = []

export async function fetchOrders(params: { startIndex: number; endIndex: number; query: ServerSideQuery; signal: AbortSignal }) {
  const log: (typeof stats.getRows)[number] = { startIndex: params.startIndex, endIndex: params.endIndex, query: params.query, at: performance.now() }
  stats.getRows.push(log)
  try {
    await delay(between(config.readDelay), params.signal)
  } catch (error) {
    log.result = 'aborted'
    throw error
  }
  const queryKey = JSON.stringify(params.query)
  if (queryKey !== lastQueryKey) {
    lastResult = applyQuery(params.query)
    lastQueryKey = queryKey
  }
  log.result = 'ok'
  // 返すのは写し(グリッドのキャッシュとサーバーの正本を分ける)
  return { rows: lastResult.slice(params.startIndex, params.endIndex).map((o) => ({ ...o })), totalRowCount: lastResult.length }
}

/** PATCH /api/purchase-orders — 変わった項目だけを受け取って保存する */
export async function patchOrders(patches: { id: number; fields: Partial<PurchaseOrder> }[]): Promise<void> {
  const log: (typeof stats.updateRows)[number] = { at: performance.now(), updates: patches }
  stats.updateRows.push(log)
  const willFail = Math.random() < config.writeFailRate
  await delay(between(config.writeDelay))
  if (willFail) {
    log.result = 'failed'
    throw new Error('保存に失敗しました(擬似サーバーの 10% の失敗)')
  }
  for (const { id, fields } of patches) {
    const target = orders[id - 1]
    if (!target) continue
    Object.assign(target, fields)
    if (config.normalizeOnSave && 'supplierId' in fields) {
      const supplier = supplierById.get(String(fields.supplierId))
      target.supplierName = supplier?.name ?? ''
      target.paymentTerms = supplier?.paymentTerms ?? ''
      target.currency = supplier?.currency ?? ''
    }
  }
  log.result = 'ok'
  lastQueryKey = null
}

export function getServerOrder(id: number): PurchaseOrder | undefined {
  return orders[id - 1]
}
