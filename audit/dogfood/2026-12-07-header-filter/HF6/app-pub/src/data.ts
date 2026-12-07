// 部品の在庫データ(種を決めた乱数で毎回同じ並び)
export type Item = {
  id: number
  code: string
  name: string
  category: string
  warehouse: string
  price: number | null
  stock: number | null
  arrival: string | null
  updated: string
  owner: string
  rank: number
  memo: string
}

export const CATEGORIES = ['文具', '電子部品', '工具', '梱包材', '事務機器']
export const WAREHOUSES = ['東京', '大阪', '名古屋', '福岡']
export const OWNERS = ['山田 太郎', '鈴木 花子', '佐藤 健', '田中 美咲', '高橋 誠', '伊藤 さくら', 'やまだ 次郎']
const NAMES = [
  'ボールペン 黒',
  'ボールペン 赤',
  'シャープペン',
  '抵抗 10kΩ',
  'コンデンサ 100µF',
  'ドライバー +2',
  'スパナ 13mm',
  '段ボール 大',
  '緩衝材 ロール',
  'ホッチキス',
  'ラベルプリンタ',
  'USB ケーブル',
  'Ｍ３ ねじ',
  'テープ 透明',
]
const MEMOS = ['', '', '', '至急', '要確認', '返品あり', '棚卸し済み']

function createRandom(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function createItems(count: number, seed = 20261207): Item[] {
  const random = createRandom(seed)
  const pick = <T,>(values: readonly T[]): T => values[Math.floor(random() * values.length)]
  return Array.from({ length: count }, (_, index) => {
    const id = index + 1
    const month = 1 + Math.floor(random() * 12)
    const day = 1 + Math.floor(random() * 28)
    const blankPrice = random() < 0.03
    const blankStock = random() < 0.04
    const blankArrival = random() < 0.05
    return {
      id,
      code: `P-${String(id).padStart(5, '0')}`,
      name: pick(NAMES),
      category: pick(CATEGORIES),
      warehouse: pick(WAREHOUSES),
      price: blankPrice ? null : (1 + Math.floor(random() * 500)) * 20,
      stock: blankStock ? null : Math.floor(random() * 300),
      arrival: blankArrival ? null : `2026-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      updated: `2026-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')} ${String(Math.floor(random() * 24)).padStart(2, '0')}:00`,
      owner: pick(OWNERS),
      rank: 1 + Math.floor(random() * 5),
      memo: pick(MEMOS),
    }
  })
}
