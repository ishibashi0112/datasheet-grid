// 倉庫別の月次在庫のデータ(生成)
export const WAREHOUSES = [
  { key: 'tokyo', title: '東京倉庫' },
  { key: 'osaka', title: '大阪倉庫' },
  { key: 'fukuoka', title: '福岡倉庫' },
  { key: 'sapporo', title: '札幌倉庫' },
] as const

export type WarehouseKey = (typeof WAREHOUSES)[number]['key']

// 年度は 4 月はじまり
export const QUARTERS = [
  { key: 'q1', title: '第1四半期', months: [4, 5, 6] },
  { key: 'q2', title: '第2四半期', months: [7, 8, 9] },
  { key: 'q3', title: '第3四半期', months: [10, 11, 12] },
  { key: 'q4', title: '第4四半期', months: [1, 2, 3] },
] as const

export const MONTHS = QUARTERS.flatMap((q) => q.months)

export const monthKey = (w: WarehouseKey, m: number) => `${w}_m${String(m).padStart(2, '0')}`

export const CATEGORIES = ['飲料', '菓子', '日用品', '冷凍', '調味料', '文具'] as const

export type Item = {
  id: number
  code: string
  name: string
  category: string
  safety: number
  [stockKey: string]: string | number | null
}

const NAMES = ['緑茶', 'ほうじ茶', '炭酸水', 'ポテトチップス', 'チョコレート', 'せんべい', 'ティッシュ', '洗剤', '冷凍餃子', 'アイス', '醤油', 'みりん', 'ボールペン', 'ノート']

// 決まった乱数(再読み込みしても同じデータ)
function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function createItems(count: number): Item[] {
  const rand = mulberry32(42)
  const items: Item[] = []
  for (let i = 0; i < count; i++) {
    const category = CATEGORIES[i % CATEGORIES.length]!
    const base = 20 + Math.floor(rand() * 180)
    const item: Item = {
      id: i + 1,
      code: `SKU-${String(i + 1).padStart(5, '0')}`,
      name: `${NAMES[i % NAMES.length]} ${Math.floor(i / NAMES.length) + 1}号`,
      category,
      safety: 10 + Math.floor(rand() * 40),
    }
    for (const w of WAREHOUSES) {
      for (const m of MONTHS) {
        // ときどき空(未棚卸し)
        item[monthKey(w.key, m)] = rand() < 0.02 ? null : Math.max(0, Math.round(base + (rand() - 0.5) * base))
      }
    }
    items.push(item)
  }
  return items
}
