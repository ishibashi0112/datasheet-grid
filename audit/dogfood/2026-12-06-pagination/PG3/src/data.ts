// 商品マスタのデータ(生成)。同じ seed なら同じ行になる。

export type Product = {
  id: number
  code: string // 品番 P-000001
  name: string // 品名
  category: string
  brand: string
  jan: string
  supplier: string
  price: number // 売価
  cost: number // 原価
  stock: number
  releaseDate: string // YYYY-MM-DD
  status: string
  note: string
}

export const CATEGORIES = ['飲料', '菓子', '日用品', '文具', '家電', '衣料', '食品', '化粧品'] as const
export const BRANDS = ['さくら堂', '富士山商会', '青葉製作所', 'みなと食品', '北斗ケミカル', '大和文具', '光電舎', '若葉アパレル'] as const
export const SUPPLIERS = ['東京物流', '大阪卸', '名古屋商事', '福岡トレード', '札幌貿易', '仙台流通'] as const
export const STATUSES = ['販売中', '入荷待ち', '販売終了'] as const

const NAME_HEADS = ['特選', 'お徳用', '国産', '無添加', '限定', '新', 'プレミアム', 'やさしい', '毎日の', '家族の']
const NAME_BODIES: Record<string, string[]> = {
  飲料: ['緑茶', 'ほうじ茶', '天然水', 'コーヒー', '麦茶', 'りんごジュース'],
  菓子: ['せんべい', 'チョコレート', 'クッキー', 'ポテトチップス', 'どら焼き', 'ようかん'],
  日用品: ['洗剤', 'ティッシュ', 'ハンドソープ', 'ゴミ袋', 'スポンジ', 'タオル'],
  文具: ['ボールペン', 'ノート', '消しゴム', '付箋', 'クリアファイル', 'のり'],
  家電: ['電気ケトル', 'ドライヤー', 'LED電球', '延長コード', '電卓', 'イヤホン'],
  衣料: ['靴下', 'Tシャツ', '手袋', 'マフラー', 'エプロン', '帽子'],
  食品: ['味噌', '醤油', '米', 'うどん', 'カレールウ', 'ふりかけ'],
  化粧品: ['化粧水', '乳液', '日焼け止め', 'リップクリーム', 'ハンドクリーム', 'シャンプー'],
}
const NAME_TAILS = ['', ' 500ml', ' 徳用', ' 3個入', ' 詰替', ' 大容量', ' ミニ', ' 12本']
const NOTES = ['', '', '', '', '季節限定', '店頭のみ', '要冷蔵', 'ネット限定', '旧パッケージあり']

// 小さな擬似乱数(mulberry32)
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const pick = <T,>(r: () => number, list: readonly T[]): T => list[Math.floor(r() * list.length)]!

const pad = (n: number, w: number) => String(n).padStart(w, '0')

export function createProduct(id: number, r: () => number): Product {
  const category = pick(r, CATEGORIES)
  const body = pick(r, NAME_BODIES[category]!)
  const cost = Math.round((50 + r() * 4950) / 10) * 10
  const price = Math.round((cost * (1.2 + r() * 0.8)) / 10) * 10
  const y = 2018 + Math.floor(r() * 8)
  const m = 1 + Math.floor(r() * 12)
  const d = 1 + Math.floor(r() * 28)
  return {
    id,
    code: `P-${pad(id, 6)}`,
    name: `${pick(r, NAME_HEADS)}${body}${pick(r, NAME_TAILS)}`,
    category,
    brand: pick(r, BRANDS),
    jan: `49${pad(Math.floor(r() * 1e11), 11)}`,
    supplier: pick(r, SUPPLIERS),
    price,
    cost,
    stock: Math.floor(r() * 500),
    releaseDate: `${y}-${pad(m, 2)}-${pad(d, 2)}`,
    status: r() < 0.8 ? '販売中' : r() < 0.6 ? '入荷待ち' : '販売終了',
    note: pick(r, NOTES),
  }
}

export function createProducts(count: number, seed = 42): Product[] {
  const r = rng(seed)
  const rows: Product[] = new Array(count)
  for (let i = 0; i < count; i += 1) rows[i] = createProduct(i + 1, r)
  return rows
}
