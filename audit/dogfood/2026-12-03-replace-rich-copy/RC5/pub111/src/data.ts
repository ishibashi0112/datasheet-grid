// 備品の貸し出しのデータ。乱数の種を固定して、開くたびに同じデータになるようにしている。
export type LendingStatus = '貸出中' | '延滞' | '返却済' | '予約'

export type Lending = {
  id: number
  lendNo: string // 貸出番号(読み取り専用)
  item: string // 備品
  assetNo: string // 備品番号(読み取り専用)
  borrower: string // 貸出先(人の名前)
  dept: string // 部署(select の値。画面は名前)
  status: LendingStatus
  lentAt: string // 貸出日 YYYY-MM-DD
  dueAt: string // 返却予定 YYYY-MM-DD
  extensions: number // 延長回数
  memo: string
}

export const DEPTS = [
  { value: 'sales', label: '営業部' },
  { value: 'ga', label: '総務部' },
  { value: 'dev', label: '開発部' },
  { value: 'hr', label: '人事部' },
  { value: 'acct', label: '経理部' },
  { value: 'mgmt', label: '管理部' },
] as const

export const STATUSES: readonly LendingStatus[] = ['貸出中', '延滞', '返却済', '予約']

const ITEMS = [
  { name: 'ノートPC ThinkPad X1', prefix: 'PC' },
  { name: 'ノートPC MacBook Air', prefix: 'PC' },
  { name: 'プロジェクター(旧型)', prefix: 'PJ' },
  { name: 'プロジェクター EPSON', prefix: 'PJ' },
  { name: 'モバイルWi-Fi', prefix: 'WF' },
  { name: 'iPad 第10世代', prefix: 'TB' },
  { name: 'デジタルカメラ', prefix: 'CM' },
  { name: '会議用マイク', prefix: 'MC' },
  { name: '社用車 プリウス', prefix: 'CR' },
  { name: '外付けモニター 27型', prefix: 'MN' },
]

const FAMILY = ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村', '小林', '加藤', '吉田', '山田']
const GIVEN = ['太郎', '花子', '一郎', '美咲', '健太', '陽菜', '翔', 'さくら', '大輔', '結衣']
const MEMOS = [
  '',
  '',
  '旧本社 3F の受付で受け渡し',
  '本社 2F 倉庫へ返却',
  '延長申請済み',
  '充電器なし',
  '(株)山田商事へ持ち出し',
  '旧本社 倉庫から出庫',
  'ケース付き',
  '(株)青葉システムの研修で使用',
]

// 種を決めると同じ並びを返す乱数(mulberry32)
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
const pad = (n: number, w = 2) => String(n).padStart(w, '0')

export function createLendings(count: number): Lending[] {
  const random = createRandom(20261203)
  return Array.from({ length: count }, (_, index) => {
    const id = index + 1
    const item = pick(random, ITEMS)
    const month = 1 + Math.floor(random() * 12)
    const day = 1 + Math.floor(random() * 28)
    const dueDay = Math.min(28, day + 1 + Math.floor(random() * 14))
    return {
      id,
      lendNo: `L-${pad(id, 5)}`,
      item: item.name,
      assetNo: `${item.prefix}-${pad(1 + Math.floor(random() * 300), 4)}`,
      borrower: `${pick(random, FAMILY)} ${pick(random, GIVEN)}`,
      dept: pick(random, DEPTS).value,
      status: pick(random, STATUSES),
      lentAt: `2026-${pad(month)}-${pad(day)}`,
      dueAt: `2026-${pad(month)}-${pad(dueDay)}`,
      extensions: Math.floor(random() * 3),
      memo: pick(random, MEMOS),
    }
  })
}
