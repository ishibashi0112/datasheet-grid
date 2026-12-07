// 取引明細のデータ(生成)
export type Status = 'draft' | 'approved' | 'returned'

export type Txn = {
  id: string
  /** ラベル行 / 伝票(ツリーの親)の印 */
  kind?: 'label' | 'voucher'
  parentId?: string | null
  date: string // YYYY-MM-DD
  dept: string
  account: string
  memo: string
  amount: number | null
  owner: string
  status: Status | ''
}

export const DEPTS = ['営業部', '総務部', '経理部', '開発部', '製造部', '購買部', '人事部', '物流部'] as const
export const ACCOUNTS = [
  '旅費交通費', '消耗品費', '通信費', '会議費', '接待交際費', '広告宣伝費', '支払手数料',
  '水道光熱費', '地代家賃', '売上高', '仕入高', '外注費', '研修費', '福利厚生費', '雑費',
] as const
const FAMILY = ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村', '小林', '加藤', '吉田', '山田', '佐々木', '松本', '井上']
const GIVEN = ['一郎', '花子', '健太', '美咲', '翔', '陽菜', '大輔', '結衣', '拓海', 'さくら', '直樹', '優子']
const MEMO_PARTS: Record<string, string[]> = {
  旅費交通費: ['東京→大阪 新幹線代', 'タクシー代(客先訪問)', '出張宿泊費 札幌', '定期券代 6か月', '高速道路料金'],
  消耗品費: ['コピー用紙 A4 10 箱', 'トナーカートリッジ', '事務用品(ボールペン他)', 'USB メモリ', 'モニター 27 インチ'],
  通信費: ['携帯電話料金', 'インターネット回線', '郵送料(レターパック)', '宅配便 送料'],
  会議費: ['打合せ 飲料代', '会議室 利用料', '弁当代(社内会議)'],
  接待交際費: ['会食(取引先 A 社)', 'お中元 送付', '手土産代', '懇親会 費用'],
  広告宣伝費: ['Web 広告 出稿', '展示会 出展料', 'チラシ 印刷'],
  支払手数料: ['振込手数料', '税理士 報酬', '登記 手数料'],
  水道光熱費: ['電気料金 本社', 'ガス料金', '水道料金'],
  地代家賃: ['本社 家賃', '倉庫 賃料', '駐車場代'],
  売上高: ['製品売上 B 社', 'サービス売上 C 社', '保守契約 D 社'],
  仕入高: ['部品仕入 E 商事', '原材料 F 工業'],
  外注費: ['システム開発 委託', 'デザイン 委託', '翻訳 委託'],
  研修費: ['新人研修 外部講師', 'セミナー 参加費'],
  福利厚生費: ['健康診断', '社員旅行 積立', '慶弔見舞金'],
  雑費: ['新聞代', '清掃 費用', 'その他'],
}

function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const pad = (n: number, w = 2) => String(n).padStart(w, '0')

export function generateTxns(count: number, seed = 42): Txn[] {
  const r = rng(seed)
  const pick = <T,>(a: readonly T[]): T => a[Math.floor(r() * a.length)]!
  const start = Date.UTC(2025, 3, 1) // 2025-04-01
  const days = 365
  const out: Txn[] = []
  for (let i = 0; i < count; i++) {
    const day = Math.floor((i / count) * days)
    const d = new Date(start + day * 86400000)
    const date = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
    const account = pick(ACCOUNTS)
    const memo = pick(MEMO_PARTS[account]!) + (r() < 0.15 ? ` ${pick(['(立替)', '(仮払)', '(要確認)', '(按分)'])}` : '')
    const sign = account === '売上高' ? 1 : 1
    const amount = r() < 0.01 ? null : Math.round((r() < 0.8 ? r() * 50000 : r() * 2000000) / 10) * 10 * sign
    const st = r()
    out.push({
      id: `T${pad(i + 1, 6)}`,
      date,
      dept: pick(DEPTS),
      account,
      memo: r() < 0.005 ? '' : memo,
      amount,
      owner: `${pick(FAMILY)} ${pick(GIVEN)}`,
      status: st < 0.6 ? 'approved' : st < 0.9 ? 'draft' : 'returned',
    })
  }
  return out
}

/** 月ごとの見出し(ラベル行)を差し込む */
export function withMonthLabels(rows: readonly Txn[]): Txn[] {
  const out: Txn[] = []
  let month = ''
  for (const row of rows) {
    const m = row.date.slice(0, 7)
    if (m !== month) {
      month = m
      out.push({ id: `L-${m}`, kind: 'label', date: '', dept: '', account: '', memo: `${m.slice(0, 4)}年${Number(m.slice(5))}月`, amount: null, owner: '', status: '' })
    }
    out.push(row)
  }
  return out
}

/** 4 明細ずつを 1 つの伝票(親)にまとめる */
export function withVouchers(rows: readonly Txn[]): Txn[] {
  const out: Txn[] = []
  for (let i = 0; i < rows.length; i += 4) {
    const first = rows[i]!
    const vid = `V-${pad(i / 4 + 1, 6)}`
    out.push({ id: vid, kind: 'voucher', parentId: null, date: first.date, dept: first.dept, account: '', memo: `伝票 ${vid}`, amount: null, owner: first.owner, status: first.status })
    for (let j = i; j < Math.min(i + 4, rows.length); j++) out.push({ ...rows[j]!, parentId: vid })
  }
  return out
}

/** ラベル行と伝票の行を外し、明細だけに戻す */
export const stripSynthetic = (rows: readonly Txn[]): Txn[] =>
  rows.filter((r) => r.kind !== 'label' && r.kind !== 'voucher').map((r) => (r.parentId === undefined ? r : stripParent(r)))

function stripParent(r: Txn): Txn {
  const { parentId: _p, ...rest } = r
  void _p
  return rest
}

export type Structure = 'flat' | 'label' | 'tree'

export function shapeRows(rows: readonly Txn[], structure: Structure): Txn[] {
  const base = stripSynthetic(rows)
  if (structure === 'label') return withMonthLabels(base)
  if (structure === 'tree') return withVouchers(base)
  return base
}
