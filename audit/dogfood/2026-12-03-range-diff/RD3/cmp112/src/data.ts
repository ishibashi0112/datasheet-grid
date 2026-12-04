// 商品マスタ(10 万行 × 12 列)の生成。種を決めた乱数なので毎回同じ表になる。

export type Product = {
  code: string // 品番(行のキー)
  name: string // 品名
  category: string
  maker: string
  spec: string
  unit: string
  price: number | null // 単価
  cost: number | null // 原価
  stock: number | null // 在庫数
  supplier: string
  updatedAt: string // 'YYYY-MM-DD'
  status: string
}

export const CATEGORIES = ['文具', '事務用品', '日用品', '食品', '飲料', '家電', '工具', '衣料'] as const
export const MAKERS = ['山田製作所', '東和産業', '北星化学', '青葉工業', '日向商事', 'さくら電機', '大和食品', '富士文具'] as const
export const UNITS = ['個', '箱', '本', '袋', '台', 'kg'] as const
export const SUPPLIERS = ['丸紅物産', '三葉商会', '中央卸売', '関西流通', '東日本商事'] as const
export const STATUSES = ['販売中', '入荷待ち', '販売終了'] as const

const ITEMS: Record<string, readonly string[]> = {
  文具: ['ボールペン', 'シャープペン', 'ノート', '消しゴム', '付箋', 'マーカー'],
  事務用品: ['クリップ', 'ホチキス', 'ファイル', 'バインダー', '封筒', '朱肉'],
  日用品: ['洗剤', 'ティッシュ', 'タオル', '歯ブラシ', 'ゴミ袋', 'スポンジ'],
  食品: ['米', '醤油', '味噌', 'そば', 'うどん', '海苔'],
  飲料: ['緑茶', '麦茶', 'コーヒー', 'ミネラルウォーター', '炭酸水', '紅茶'],
  家電: ['電気ケトル', 'ドライヤー', 'LED電球', '延長コード', '扇風機', '加湿器'],
  工具: ['ドライバー', 'スパナ', 'ペンチ', 'メジャー', 'ハンマー', 'カッター'],
  衣料: ['Tシャツ', '靴下', '手袋', '作業着', 'エプロン', 'キャップ'],
}
const ADJ = ['スタンダード', 'プレミアム', 'エコ', '業務用', 'ミニ', 'ワイド', '徳用', '限定']
const COLORS = ['黒', '赤', '青', '白', '緑', '透明']

export const mulberry32 = (seed: number) => {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const pick = <T,>(rnd: () => number, list: readonly T[]): T => list[Math.floor(rnd() * list.length)]!

export const formatCode = (n: number) => `P${String(n).padStart(6, '0')}`

const pad2 = (n: number) => String(n).padStart(2, '0')
export const dateOf = (rnd: () => number) => `2026-${pad2(1 + Math.floor(rnd() * 11))}-${pad2(1 + Math.floor(rnd() * 28))}`

export const createProduct = (n: number, rnd: () => number): Product => {
  const category = pick(rnd, CATEGORIES)
  const item = pick(rnd, ITEMS[category]!)
  const price = Math.round((100 + rnd() * 19_900) / 10) * 10
  return {
    code: formatCode(n),
    name: `${pick(rnd, ADJ)} ${item} ${pick(rnd, COLORS)}`,
    category,
    maker: pick(rnd, MAKERS),
    spec: `${1 + Math.floor(rnd() * 50)}${pick(rnd, ['mm', 'cm', 'ml', 'g', '枚', '入'])}`,
    unit: pick(rnd, UNITS),
    price,
    cost: Math.round(price * (0.5 + rnd() * 0.3)),
    stock: Math.floor(rnd() * 2_000),
    supplier: pick(rnd, SUPPLIERS),
    updatedAt: dateOf(rnd),
    status: rnd() < 0.85 ? '販売中' : rnd() < 0.5 ? '入荷待ち' : '販売終了',
  }
}

export const createMaster = (count: number): Product[] => {
  const rnd = mulberry32(20261204)
  const rows: Product[] = new Array(count)
  for (let i = 0; i < count; i += 1) rows[i] = createProduct(i + 1, rnd)
  return rows
}
