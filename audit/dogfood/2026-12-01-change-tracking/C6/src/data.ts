// 売上明細(100 万行 × 30 列)と、商品 × 日別の出荷計画(5,000 行 × 200 列)を作る。
// 乱数は種を固定して、毎回同じデータにする(計測をそろえるため)。

export type SaleRow = {
  id: number
  date: string
  store: string
  staff: string
  customer: string
  product: string
  category: string
  qty: number | null
  price: number | null
  discount: number | null
  status: string
  paid: boolean
  margin: number | null
  stock: number | null
  region: string
  channel: string
  note: string
  cost: number | null
  tax: number | null
  ship: number | null
  points: number | null
  returns: number | null
  rating: number | null
  lead: number | null
  weight: number | null
  lot: string
  priority: string
  memo: string
  updatedBy: string
}

export type PlanRow = {
  id: string
  name: string
  category: string
  // d001 〜 d196: 日別の出荷数(d141 以降は未入力の計画)
  [day: `d${string}`]: number | null
}

function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const FAMILY = ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村', '小林', '加藤', '吉田', '山田', '佐々木', '山口', '松本', '井上', '木村', '林', '斎藤', '清水']
const GIVEN = ['太郎', '花子', '一郎', '美咲', '健太', '陽菜', '翔', '結衣', '大輝', 'さくら', '蓮', '葵', '悠真', '凛', '湊', '芽依']
export const STORES = ['札幌本店', '仙台駅前店', '新宿西口店', '渋谷店', '横浜みなとみらい店', '名古屋栄店', '京都四条店', '大阪梅田店', '神戸三宮店', '広島本通店', '福岡天神店', '那覇国際通り店']
export const CATEGORIES = ['食品', '飲料', '日用品', '家電', '衣料', '文具', '玩具', '化粧品']
export const STATUSES = ['受付', '出荷済', '保留', '取消']
export const REGIONS = ['北海道', '東北', '関東', '中部', '近畿', '中国', '九州', '沖縄']
export const CHANNELS = ['店頭', '通販', '法人', 'アプリ']
export const PRIORITIES = ['高', '中', '低']
const PRODUCT_HEAD = ['北海道産', '国産', '有機', '徳用', '限定', '定番', '新作', '季節の']
const PRODUCT_TAIL = ['緑茶ティーバッグ', 'ミネラルウォーター', '洗濯洗剤', 'ハンドソープ', 'ボールペン', 'ノート', 'ドライヤー', '電気ケトル', 'Tシャツ', '靴下', '積み木', 'パズル', '化粧水', '日焼け止め', 'せんべい', 'チョコレート']
const COMPANIES = ['株式会社あおば', '山田商事', 'ひかり物産', '東都システム', '株式会社みらい', '丸三商店', 'さくら食品', '北斗運輸']

const PEOPLE = FAMILY.flatMap((f) => GIVEN.map((g) => `${f} ${g}`))
const PRODUCTS = PRODUCT_HEAD.flatMap((h) => PRODUCT_TAIL.map((t) => `${h}${t}`))
const CUSTOMERS = [...COMPANIES, ...PEOPLE.slice(0, 80).map((p) => `${p} 様`)]
const DATES: string[] = []
for (let d = 0; d < 365; d++) {
  const dt = new Date(Date.UTC(2026, 0, 1 + d))
  DATES.push(dt.toISOString().slice(0, 10))
}
const LOTS = Array.from({ length: 500 }, (_, i) => `L-${String(i + 1).padStart(4, '0')}`)

export function createSales(count: number): SaleRow[] {
  const rnd = mulberry32(20261201)
  const pick = <V,>(arr: readonly V[]) => arr[Math.floor(rnd() * arr.length)] as V
  const rows: SaleRow[] = new Array(count)
  for (let i = 0; i < count; i++) {
    const qty = 1 + Math.floor(rnd() * 120)
    const price = (1 + Math.floor(rnd() * 300)) * 10
    rows[i] = {
      id: 1_000_000 + i,
      date: pick(DATES),
      store: pick(STORES),
      staff: pick(PEOPLE),
      customer: pick(CUSTOMERS),
      product: pick(PRODUCTS),
      category: pick(CATEGORIES),
      qty,
      price,
      discount: Math.floor(rnd() * 30),
      status: pick(STATUSES),
      paid: rnd() < 0.7,
      margin: Math.round((rnd() * 60 - 15) * 10) / 10,
      stock: Math.floor(rnd() * 500),
      region: pick(REGIONS),
      channel: pick(CHANNELS),
      note: '',
      cost: Math.round(price * 0.6),
      tax: Math.round(qty * price * 0.1),
      ship: rnd() < 0.5 ? 0 : 550,
      points: Math.floor(rnd() * 200),
      returns: rnd() < 0.95 ? 0 : 1 + Math.floor(rnd() * 3),
      rating: 1 + Math.floor(rnd() * 5),
      lead: 1 + Math.floor(rnd() * 14),
      weight: Math.round(rnd() * 200) / 10,
      lot: pick(LOTS),
      priority: pick(PRIORITIES),
      memo: '',
      updatedBy: pick(PEOPLE),
    }
  }
  return rows
}

export const DAY_COUNT = 196
export const ACTUAL_DAYS = 140
export const dayKey = (d: number) => `d${String(d).padStart(3, '0')}` as const

export function createPlan(count: number): PlanRow[] {
  const rnd = mulberry32(42)
  const rows: PlanRow[] = new Array(count)
  for (let i = 0; i < count; i++) {
    const row: PlanRow = {
      id: `P-${String(i + 1).padStart(5, '0')}`,
      name: PRODUCTS[i % PRODUCTS.length] as string,
      category: CATEGORIES[i % CATEGORIES.length] as string,
    }
    const base = 5 + Math.floor(rnd() * 80)
    for (let d = 1; d <= DAY_COUNT; d++) {
      row[dayKey(d)] = d <= ACTUAL_DAYS ? Math.max(0, base + Math.floor(rnd() * 21) - 10) : null
    }
    rows[i] = row
  }
  return rows
}
