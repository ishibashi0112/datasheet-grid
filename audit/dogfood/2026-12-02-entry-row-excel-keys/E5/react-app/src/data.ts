// 見積明細のデータ。種を固定した乱数で、開くたびに同じ明細になる。
export type Category = '製品' | '部品' | '作業費' | '諸経費'

export type Line = {
  id: string
  code: string
  name: string
  qty: number | null
  unitPrice: number | null
  category: Category | null
  dueDate: string | null
}

export const CATEGORIES: readonly Category[] = ['製品', '部品', '作業費', '諸経費']

const PRODUCTS: Record<Category, string[]> = {
  製品: ['制御盤 A 型', '搬送ユニット', '検査装置', '小型コンベヤ', '計量器'],
  部品: ['ボルト M8', 'ベアリング', 'リレー', '端子台', 'ケーブル 2m', 'センサー'],
  作業費: ['据付作業', '試運転調整', '配線工事', '設計費', '現地立会'],
  諸経費: ['運搬費', '交通費', '梱包費', '管理費'],
}

function createRandom(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const pick = <T,>(random: () => number, values: readonly T[]): T => values[Math.floor(random() * values.length)]

export function createLines(count: number): Line[] {
  const random = createRandom(20261202)
  const lines: Line[] = []
  for (let i = 1; i <= count; i++) {
    const category = pick(random, CATEGORIES)
    const month = 1 + Math.floor(random() * 3)
    const day = 1 + Math.floor(random() * 28)
    lines.push({
      id: `L-${String(i).padStart(6, '0')}`,
      code: `${category === '製品' ? 'PRD' : category === '部品' ? 'PRT' : category === '作業費' ? 'WRK' : 'EXP'}-${String(1000 + i)}`,
      name: pick(random, PRODUCTS[category]),
      qty: category === '作業費' || category === '諸経費' ? 1 : 1 + Math.floor(random() * 50),
      unitPrice: (1 + Math.floor(random() * 500)) * 100,
      category,
      dueDate: `2027-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    })
  }
  return lines
}

// 入力行で新しい行を作る。id はクライアントで UUID を振り、サーバーはそのまま使う。
export function createEmptyLine(): Line {
  return { id: `new-${crypto.randomUUID()}`, code: '', name: '', qty: null, unitPrice: null, category: null, dueDate: null }
}
