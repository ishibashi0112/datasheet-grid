// 画面で使うデータ(生成)。実際のアプリでは API から取ってくる。

export type PurchaseLine = {
  id: string
  poNo: string
  kind: '物品' | '役務'
  supplier: string
  item: string
  category: string
  dept: string
  qty: number | null
  price: number | null
  status: string
  tags: string[]
  due: string
  note: string
}

export const SUPPLIERS = [
  '(株)東京文具',
  '大阪物産(株)',
  '名古屋工業株式会社',
  '(株)福岡システム',
  '札幌オフィス',
  '仙台サービス(株)',
]
export const GOODS_CATEGORIES = [
  { value: 'stationery', label: '文具' },
  { value: 'furniture', label: '什器' },
  { value: 'device', label: '機器' },
  { value: 'consumable', label: '消耗品' },
]
export const STATUS_OPTIONS = [
  { value: '下書き', label: '下書き' },
  { value: '申請中', label: '申請中' },
  { value: '承認済', label: '承認済' },
  { value: '発注済', label: '発注済' },
]
export const TAG_OPTIONS = [
  { value: 'urgent', label: '至急' },
  { value: 'split', label: '分納' },
  { value: 'check', label: '要確認' },
  { value: 'regular', label: '定期' },
]
export const DEPTS: Record<string, string> = {
  D01: '総務部',
  D02: '営業部',
  D03: '開発部',
  D04: '経理部',
}

const ITEMS_GOODS = ['ボールペン 黒', 'コピー用紙 A4', 'オフィスチェア', 'ノートPC', 'ホワイトボード', 'クリアファイル', 'モニター 27型', 'トナー']
const ITEMS_SERVICE = ['清掃作業', '保守点検', '翻訳業務', 'システム保守', '研修講師', '配送代行']
const SERVICE_CATS = ['年間契約', 'スポット', '月額']

function createRandom(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function createPurchaseLines(count: number): PurchaseLine[] {
  const random = createRandom(20261203)
  const pick = <T,>(values: readonly T[]): T => values[Math.floor(random() * values.length)]
  return Array.from({ length: count }, (_, index) => {
    const kind = random() < 0.7 ? '物品' : '役務'
    const n = index + 1
    return {
      id: `L${String(n).padStart(4, '0')}`,
      poNo: `PO-2026-${String(n).padStart(4, '0')}`,
      kind,
      supplier: pick(SUPPLIERS),
      item: kind === '物品' ? pick(ITEMS_GOODS) : pick(ITEMS_SERVICE),
      category: kind === '物品' ? pick(GOODS_CATEGORIES).value : pick(SERVICE_CATS),
      dept: pick(Object.keys(DEPTS)),
      qty: 1 + Math.floor(random() * 50),
      price: (1 + Math.floor(random() * 300)) * 100,
      status: pick(STATUS_OPTIONS).value,
      tags: random() < 0.4 ? [pick(TAG_OPTIONS).value] : [],
      due: `2026-${String(1 + Math.floor(random() * 12)).padStart(2, '0')}-${String(1 + Math.floor(random() * 28)).padStart(2, '0')}`,
      note: random() < 0.3 ? '東京本社へ納品' : random() < 0.5 ? '大阪支店へ納品' : '',
    }
  })
}

// 部署予算(ツリー)
export type DeptBudget = { id: string; parentId: string | null; name: string; manager: string; budget: number; note: string }

export function createDeptBudgets(): DeptBudget[] {
  const rows: DeptBudget[] = []
  const tops = [
    { id: 'hq', name: '本社', manager: '山田 太郎' },
    { id: 'east', name: '東日本営業本部', manager: '佐藤 花子' },
    { id: 'west', name: '西日本営業本部', manager: '鈴木 一郎' },
  ]
  let n = 0
  for (const top of tops) {
    rows.push({ id: top.id, parentId: null, name: top.name, manager: top.manager, budget: 0, note: '' })
    for (let i = 1; i <= 4; i++) {
      const childId = `${top.id}-${i}`
      rows.push({ id: childId, parentId: top.id, name: `${top.name} 第${i}課`, manager: `課長 ${['田中', '伊藤', '渡辺', '中村'][i - 1]}`, budget: 0, note: i === 2 ? '東京で調整中' : '' })
      for (let j = 1; j <= 3; j++) {
        n++
        rows.push({ id: `${childId}-${j}`, parentId: childId, name: `チーム${String.fromCharCode(64 + j)}(東京)`, manager: `担当 ${n}`, budget: 1_000_000 + n * 12_345, note: j === 3 ? '東京から移管予定' : '' })
      }
    }
  }
  return rows
}

// 売上(行グループ)
export type Sale = { id: number; region: string; rep: string; product: string; amount: number; memo: string }

export function createSales(count: number): Sale[] {
  const random = createRandom(42)
  const regions = ['関東', '関西', '中部', '九州']
  const reps = ['山田', '佐藤', '鈴木', '高橋']
  const products = ['東京ブレンド', '大阪ミックス', '名古屋セット', '博多詰め合わせ']
  return Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    region: regions[Math.floor(random() * regions.length)],
    rep: reps[Math.floor(random() * reps.length)],
    product: products[Math.floor(random() * products.length)],
    amount: (1 + Math.floor(random() * 90)) * 1000,
    memo: random() < 0.3 ? '東京で受注' : '',
  }))
}

// 見積書(ラベル行)
export type QuoteLine = { id: string; kind?: 'label'; code: string; name: string; qty: number | null; unitPrice: number | null; memo: string }

export function createQuoteLines(): QuoteLine[] {
  const sections = [
    { title: '第1章 東京本社 工事', items: ['東京本社 内装', '東京本社 電気', '東京本社 空調'] },
    { title: '第2章 大阪支店 工事', items: ['大阪支店 内装', '大阪支店 配線'] },
    { title: '第3章 共通費', items: ['現場管理費(東京)', '諸経費'] },
  ]
  const rows: QuoteLine[] = []
  let n = 0
  sections.forEach((section, s) => {
    rows.push({ id: `label-${s}`, kind: 'label', code: '', name: section.title, qty: null, unitPrice: null, memo: '' })
    for (const item of section.items) {
      n++
      rows.push({ id: `q${n}`, code: `Q-${String(n).padStart(3, '0')}`, name: item, qty: n * 2, unitPrice: 10_000 * n, memo: n % 2 === 0 ? '東京で確認' : '' })
    }
  })
  return rows
}
