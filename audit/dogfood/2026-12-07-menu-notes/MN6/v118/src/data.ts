// 経費精算の明細。毎回同じデータになるよう、種つきの乱数で作る。
export type Claim = {
  id: number
  claimNo: string
  applicant: string
  dept: string
  category: string
  amount: number | null
  date: string
  status: string
  memo: string
}

export type ClaimLine = {
  id: number
  item: string
  qty: number | null
  unitPrice: number | null
}

export const DEPTS = ['営業部', '開発部', '総務部', '経理部', '人事部', '品質保証部'] as const
export const CATEGORIES = ['交通費', '会議費', '接待交際費', '消耗品費', '通信費', '書籍費'] as const
export const STATUSES = ['申請中', '承認済', '差戻し', '精算済'] as const
const FAMILY = ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村', '小林', '加藤', '吉田', '山田']
const GIVEN = ['太郎', '花子', '一郎', '美咲', '健太', '陽子', '翔', 'さくら', '大輔', '優子']
const MEMOS = ['', '', '', '新幹線 東京-大阪', 'タクシー代', '取引先との会食', 'USB メモリ', '技術書 2 冊', '']

function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const pick = <T,>(rand: () => number, list: readonly T[]): T => list[Math.floor(rand() * list.length)] as T

export function createClaims(count: number): Claim[] {
  const rand = mulberry32(20261207)
  const rows: Claim[] = []
  for (let i = 0; i < count; i += 1) {
    const day = 1 + Math.floor(rand() * 28)
    const month = 9 + Math.floor(rand() * 3)
    const amount = rand() < 0.04 ? null : Math.round(rand() * rand() * 180000 / 10) * 10
    rows.push({
      id: i + 1,
      claimNo: `EX-${String(24000 + i + 1).padStart(6, '0')}`,
      applicant: `${pick(rand, FAMILY)} ${pick(rand, GIVEN)}`,
      dept: pick(rand, DEPTS),
      category: pick(rand, CATEGORIES),
      amount,
      date: `2026-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      status: pick(rand, STATUSES),
      memo: pick(rand, MEMOS),
    })
  }
  return rows
}

export function createLines(): ClaimLine[] {
  return [
    { id: 1, item: '新幹線(往路)', qty: 1, unitPrice: 14720 },
    { id: 2, item: '新幹線(復路)', qty: 1, unitPrice: 14720 },
    { id: 3, item: '宿泊', qty: 2, unitPrice: 9800 },
    { id: 4, item: '昼食', qty: 2, unitPrice: 1200 },
    { id: 5, item: '地下鉄', qty: 4, unitPrice: 210 },
  ]
}

// 擬似のサーバー(遅延と、たまに失敗)。
let saveCount = 0
export function saveToServer<T>(payload: T): Promise<T> {
  saveCount += 1
  const fail = new URLSearchParams(location.search).get('failSave') === '1' || saveCount % 10 === 0
  const delay = 300 + (saveCount * 137) % 500
  return new Promise((resolve, reject) => {
    setTimeout(() => (fail ? reject(new Error('保存に失敗しました(サーバー)')) : resolve(payload)), delay)
  })
}
