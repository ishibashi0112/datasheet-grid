import type { GridSelectEditorOption } from '@ishibashi0112/spreadsheet-grid'

export type OrderStatus = '受付' | '手配中' | '出荷済' | '保留' | 'キャンセル'

export type Order = {
  id: string // 受注番号
  customer: string // 取引先
  rep: string // 担当(社員コード)
  item: string // 品名
  qty: number | null
  unitPrice: number | null
  status: OrderStatus | string
  momRate: number | null // 前月比 %
  dueDate: string | null // YYYY-MM-DD
  note: string
}

export const REPS: GridSelectEditorOption[] = [
  { value: 'E001', label: '佐藤 花子' },
  { value: 'E002', label: '鈴木 一郎' },
  { value: 'E003', label: '高橋 美咲' },
  { value: 'E004', label: '田中 健太' },
  { value: 'E005', label: '伊藤 直子' },
  { value: 'E006', label: '渡辺 翔' },
  { value: 'E007', label: '山本 さくら' },
  { value: 'E008', label: '佐藤 一郎' },
]
export const repLabel = new Map(REPS.map((o) => [o.value, o.label ?? o.value]))

export const STATUSES: GridSelectEditorOption[] = [
  { value: '受付', label: '受付' },
  { value: '手配中', label: '手配中' },
  { value: '出荷済', label: '出荷済' },
  { value: '保留', label: '保留' },
  { value: 'キャンセル', label: 'キャンセル' },
]

const CUSTOMERS = [
  '(株)山田商事',
  '(株)青葉システム',
  '（株）佐藤工業',
  '株式会社鈴木製作所',
  '田中電機(株)',
  '有限会社高橋物産',
  '(有)伊藤商店',
  '(株)北斗ロジスティクス',
  '合同会社みどり企画',
  '株式会社東海精機',
  '(株)大和フーズ',
  '中央印刷(株)',
]

const ITEMS = [
  'A4コピー用紙 500枚',
  'ボールペン 黒 10本',
  'トナーカートリッジ TN-29J',
  'クリアファイル 100枚',
  '段ボール箱 60サイズ',
  'ガムテープ 布 50mm',
  'ノートPC スタンド',
  'USBメモリ 64GB',
  'ホワイトボードマーカー 赤',
  '封筒 長3 クラフト',
]

const NOTES = [
  '',
  '',
  '',
  '急ぎ',
  '請求書は(株)山田商事 本社宛',
  '午前中着指定',
  '分納可',
  '前回と同じ梱包で',
  '担当: 佐藤 花子 に確認済み',
  '(株)北斗ロジスティクス 経由で配送',
]

function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function createOrders(count = 2000): Order[] {
  const rand = mulberry32(20261203)
  const pick = <V,>(arr: readonly V[]): V => arr[Math.floor(rand() * arr.length)]!
  const statuses: OrderStatus[] = ['受付', '手配中', '出荷済', '保留', 'キャンセル']
  const rows: Order[] = []
  const base = Date.UTC(2026, 11, 1)
  for (let i = 0; i < count; i++) {
    const due = new Date(base + Math.floor(rand() * 90 - 20) * 86400000)
    rows.push({
      id: `SO-26-${String(i + 1).padStart(5, '0')}`,
      customer: pick(CUSTOMERS),
      rep: i === 7 ? 'E099' : String(pick(REPS).value), // E099 = 退職した担当(候補に無い値)
      item: pick(ITEMS),
      qty: 1 + Math.floor(rand() * 200),
      unitPrice: Math.round((100 + rand() * 50000) / 10) * 10,
      status: pick(statuses),
      momRate: Math.round((rand() * 80 - 40) * 10) / 10,
      dueDate: due.toISOString().slice(0, 10),
      note: pick(NOTES),
    })
  }
  return rows
}
