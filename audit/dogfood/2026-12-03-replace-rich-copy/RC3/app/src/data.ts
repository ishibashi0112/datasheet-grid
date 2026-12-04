// 商品マスタのサンプルデータ。乱数の種を固定して、開くたびに同じデータにする。
export type Category = 'stationery' | 'office' | 'daily' | 'food' | 'appliance'

export type Product = {
  id: number
  code: string
  name: string
  category: Category
  maker: string
  spec: string
  color: string
  unit: string
  price: number
  stock: number | null
  jan: string
  origin: string
  status: '販売中' | '取扱停止' | '新規'
  updatedAt: string
  description: string
}

export const CATEGORY_OPTIONS: { value: Category; label: string }[] = [
  { value: 'stationery', label: '文具' },
  { value: 'office', label: '事務用品' },
  { value: 'daily', label: '日用品' },
  { value: 'food', label: '食品' },
  { value: 'appliance', label: '家電' },
]

export const UNITS = ['個', '箱', '本', '冊', '袋', 'セット'] as const
export const STATUSES = ['販売中', '取扱停止', '新規'] as const

// (株) が付く会社が多め(言い換えの置換の題材)
export const MAKERS = [
  '(株)山田製作所',
  '田中工業(株)',
  '(株)ミドリ文具',
  '有限会社佐藤商店',
  '(株)北斗化成',
  '鈴木紙工(株)',
  '高橋産業株式会社',
  '(株)いろは食品',
  '中村電機(株)',
  '合同会社小林ラボ',
]

const PRODUCTS: Record<Category, string[]> = {
  stationery: ['ボールペン', 'シャープペンシル', 'ノート', '付箋', '消しゴム', '蛍光ペン'],
  office: ['クリアファイル', 'ホッチキス', 'ファイルボックス', 'コピー用紙', 'ラベルシール'],
  daily: ['洗剤', 'ハンドソープ', 'ゴミ袋', 'ティッシュ', 'タオル'],
  food: ['緑茶', 'コーヒー豆', 'ほうじ茶', 'クッキー', 'ミネラルウォーター'],
  appliance: ['電気ケトル', 'デスクライト', '電卓', 'USB充電器', '延長コード'],
}
const COLORS = ['黒', '赤', '青', '白', '緑', 'ブラック', 'ホワイト', '透明']
const SPECS = ['A4', 'B5', '0.5mm', '0.7mm', '500ml', '1L', '100枚入', '10本入', '徳用']
const ORIGINS = ['日本', '中国', 'ベトナム', 'タイ', '台湾']

function createRandom(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const pick = <T,>(random: () => number, values: readonly T[]): T => values[Math.floor(random() * values.length)]!

export function createProducts(count: number): Product[] {
  const random = createRandom(20261203)
  const rows: Product[] = new Array(count)
  for (let index = 0; index < count; index += 1) {
    const id = index + 1
    const category = pick(random, CATEGORY_OPTIONS).value
    const maker = pick(random, MAKERS)
    const name = pick(random, PRODUCTS[category])
    const color = pick(random, COLORS)
    const month = 1 + Math.floor(random() * 12)
    const day = 1 + Math.floor(random() * 28)
    rows[index] = {
      id,
      code: `P-${String(id).padStart(6, '0')}`,
      name: `${name} ${pick(random, SPECS)}`,
      category,
      maker,
      spec: pick(random, SPECS),
      color,
      unit: pick(random, UNITS),
      price: (1 + Math.floor(random() * 500)) * 10,
      stock: random() < 0.05 ? null : Math.floor(random() * 1000),
      jan: `49${String(Math.floor(random() * 1e11)).padStart(11, '0')}`,
      origin: pick(random, ORIGINS),
      status: random() < 0.8 ? '販売中' : random() < 0.5 ? '取扱停止' : '新規',
      updatedAt: `2026-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      description: `${maker.replace(/\(株\)|株式会社|有限会社|合同会社/g, '')}の${name}。色は${color}。`,
    }
  }
  return rows
}
