// 注文明細の擬似データと擬似サーバー(ブラウザ内)

export type Status = '受付' | '引当済' | '出荷済' | '請求済' | '保留'
export const STATUS_OPTIONS: { value: Status; label: string }[] = [
  { value: '受付', label: '受付' },
  { value: '引当済', label: '引当済' },
  { value: '出荷済', label: '出荷済' },
  { value: '請求済', label: '請求済' },
  { value: '保留', label: '保留' },
]

export type OrderLine = {
  kind: 'line'
  id: string // 明細 ID
  orderNo: string
  customer: string
  orderDate: string // YYYY-MM-DD
  month: string // YYYY-MM(グループ用)
  product: string
  qty: number
  unitPrice: number
  status: Status[]
  memo: string
  parentId?: string | null // ツリー用
}

export type OrderHeader = {
  kind: 'order'
  id: string
  orderNo: string
  customer: string
  orderDate: string
  month: string
  product: string
  qty: number
  unitPrice: number
  status: Status[]
  memo: string
  parentId: null
}

export type CustomerLabel = {
  kind: 'label'
  id: string
  customer: string
  orderNo: string
  orderDate: string
  month: string
  product: string
  qty: number
  unitPrice: number
  status: Status[]
  memo: string
  parentId?: null
}

export type Row = OrderLine | OrderHeader | CustomerLabel

const CUSTOMERS = [
  '株式会社山田製作所', '有限会社佐藤商店', '田中工業株式会社', '鈴木電機株式会社', '高橋物産株式会社',
  '伊藤建設株式会社', '渡辺食品株式会社', '中村運輸株式会社', '小林化学株式会社', '加藤精機株式会社',
  '吉田印刷株式会社', '山口テキスタイル', '松本ファーマ株式会社', '井上ホールディングス', '木村ベーカリー',
  '林システム株式会社', '斎藤プラスチック', '清水エンジニアリング', '山崎フーズ', '森永トレーディング',
  '池田製紙株式会社', '橋本鋼材', '阿部ガラス工業', '石川電子', '前田商事', '藤田技研', '岡田薬品',
  '後藤建材', '長谷川物流', '村上モータース', '近藤ゴム工業', '石井ケミカル', '坂本医療器', '遠藤織物',
  '青木酒造', '藤井楽器', '西村デザイン', '福田農園', '太田ソフトウェア', '三浦水産',
]
const PRODUCTS = [
  'ボールペン(黒)10本入', 'A4 コピー用紙 500 枚', 'クリアファイル 20 枚', 'ホッチキス針 No.10', '付箋 75×75',
  'ノート B5 5 冊', '電卓 12 桁', '段ボール 120 サイズ', 'ガムテープ 50mm', '軍手 12 双',
  'USB メモリ 64GB', 'マウス(無線)', 'キーボード(テンキー付)', 'モニター 24 型', 'LAN ケーブル 5m',
  'トナー カートリッジ', 'インクジェット用紙', '封筒 長形 3 号 100 枚', '名刺用紙', 'ラベルシール A4',
  'コーヒー豆 1kg', '緑茶ティーバッグ 100 包', '紙コップ 200 個', 'ペーパータオル 25 束', '洗剤 詰め替え',
]
const MEMOS = [
  '', '', '', '', '', '', '急ぎ', '午前中に配達', '請求書は月末締め\n別送でお願いします',
  '倉庫 B から出荷', '検品済み', '担当: 佐々木\n内線 1234\n不在時は総務へ',
]

// 決まった乱数
function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function pad(n: number, w: number) {
  return String(n).padStart(w, '0')
}

function addDays(base: Date, days: number) {
  const d = new Date(base.getTime() + days * 86400000)
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1, 2)}-${pad(d.getUTCDate(), 2)}`
}

export function generateLines(total = 100_000): OrderLine[] {
  const rand = mulberry32(20261206)
  const lines: OrderLine[] = []
  const base = new Date(Date.UTC(2025, 0, 6))
  let orderSeq = 1
  let dayOffset = 0
  let customerIdx = 0
  let customerRunLeft = 0
  while (lines.length < total) {
    if (customerRunLeft <= 0) {
      customerIdx = Math.floor(rand() * CUSTOMERS.length)
      customerRunLeft = 1 + Math.floor(rand() * 3) // 同じ顧客が 1〜3 件続けて注文
    }
    customerRunLeft--
    const orderNo = `ORD-${pad(orderSeq, 6)}`
    // 5 番目の注文だけ、何百行もある大口の注文(1 画面より高い結合)
    const lineCount = orderSeq === 5 ? 320 : 1 + Math.floor(rand() * 8)
    if (rand() < 0.35) dayOffset++
    const orderDate = addDays(base, dayOffset)
    for (let i = 0; i < lineCount && lines.length < total; i++) {
      const st: Status[] = rand() < 0.5 ? ['受付'] : rand() < 0.5 ? ['引当済', '出荷済'] : ['請求済']
      lines.push({
        kind: 'line',
        id: `${orderNo}-${pad(i + 1, 3)}`,
        orderNo,
        customer: CUSTOMERS[customerIdx]!,
        orderDate,
        month: orderDate.slice(0, 7),
        product: PRODUCTS[Math.floor(rand() * PRODUCTS.length)]!,
        qty: 1 + Math.floor(rand() * 50),
        unitPrice: (1 + Math.floor(rand() * 200)) * 50,
        status: st,
        memo: MEMOS[Math.floor(rand() * MEMOS.length)]!,
      })
    }
    orderSeq++
  }
  return lines
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export type SavePayload = { rowKey: string; changes: Record<string, unknown> }[]

// 擬似サーバー
export const fakeServer = {
  saved: [] as SavePayload[],
  saveCount: 0,
  async fetchLines(total = 100_000): Promise<OrderLine[]> {
    await sleep(700)
    return generateLines(total)
  },
  async save(payload: SavePayload): Promise<{ ok: true }> {
    await sleep(500)
    this.saveCount++
    // 5 回に 1 回は失敗
    if (this.saveCount % 5 === 0) {
      throw new Error('サーバーエラー(503)')
    }
    this.saved.push(payload)
    return { ok: true }
  },
}
