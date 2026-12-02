// 棚卸しの在庫データ(生成)。同じ件数なら毎回同じ中身になるよう、種付きの乱数で作る。

export type Item = {
  id: string
  code: string
  name: string
  category: string
  warehouse: string
  location: string
  unit: string
  bookQty: number | null
  countQty: number | null
  price: number | null
  countedAt: string | null
  staff: string
  status: string
  note: string
}

export const CATEGORIES = ['文具', '電材', '工具', '消耗品', '梱包材', '食品', '日用品', '部品'] as const
export const WAREHOUSES = ['東京第一', '東京第二', '大阪', '名古屋', '福岡', '札幌'] as const
export const UNITS = ['個', '箱', '本', '枚', 'kg', 'm'] as const
export const STAFF = ['佐藤 健', '鈴木 花子', '高橋 誠', '田中 美咲', '伊藤 翔', '渡辺 さくら', '山本 大輔', '中村 由美'] as const
export const STATUSES = ['未確認', '確認済み', '差異あり', '再確認'] as const

const NAME_HEAD = ['ボールペン', '蛍光ペン', 'ノート', 'ガムテープ', '段ボール', 'ドライバー', 'レンチ', '電線', 'ブレーカー', 'コンセント', '軍手', 'マスク', '洗剤', 'ティッシュ', 'ボルト', 'ナット', 'ワッシャー', '緩衝材', 'お茶', 'コーヒー豆']
const NAME_TAIL = ['(黒)', '(赤)', 'A4', 'B5', '大', '中', '小', '徳用', '業務用', '5 本入り', '10 個入り', 'ステンレス', '樹脂', '国産']

function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const pick = <T,>(rand: () => number, list: readonly T[]): T => list[Math.floor(rand() * list.length)] as T
const pad = (n: number, width: number) => String(n).padStart(width, '0')

export function createItems(count: number): Item[] {
  const rand = mulberry32(20261202)
  const items: Item[] = new Array(count)
  for (let i = 0; i < count; i += 1) {
    const bookQty = Math.floor(rand() * 500)
    const counted = rand() < 0.6
    const countQty = counted ? Math.max(0, bookQty + (rand() < 0.1 ? Math.floor(rand() * 11) - 5 : 0)) : null
    const month = 1 + Math.floor(rand() * 11)
    const day = 1 + Math.floor(rand() * 28)
    items[i] = {
      id: `inv-${pad(i + 1, 6)}`,
      code: `P-${pad(10000 + i, 6)}`,
      name: `${pick(rand, NAME_HEAD)} ${pick(rand, NAME_TAIL)}`,
      category: pick(rand, CATEGORIES),
      warehouse: pick(rand, WAREHOUSES),
      location: `${String.fromCharCode(65 + Math.floor(rand() * 8))}-${pad(1 + Math.floor(rand() * 40), 2)}-${pad(1 + Math.floor(rand() * 6), 2)}`,
      unit: pick(rand, UNITS),
      bookQty,
      countQty,
      price: Math.round(50 + rand() * 9950),
      countedAt: counted ? `2026-${pad(month, 2)}-${pad(day, 2)}` : null,
      staff: counted ? pick(rand, STAFF) : '',
      status: counted ? (countQty === bookQty ? '確認済み' : '差異あり') : '未確認',
      note: rand() < 0.05 ? '棚の奥に別ロットあり' : '',
    }
  }
  return items
}

export function createEmptyItem(): Item {
  return {
    id: `new-${crypto.randomUUID()}`,
    code: '',
    name: '',
    category: '',
    warehouse: '',
    location: '',
    unit: '個',
    bookQty: 0,
    countQty: null,
    price: null,
    countedAt: null,
    staff: '',
    status: '未確認',
    note: '',
  }
}
