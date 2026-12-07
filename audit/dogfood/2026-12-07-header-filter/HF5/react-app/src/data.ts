// 当番の申し送りのデータ(種を固定した乱数で毎回同じ並び)
export type Handover = {
  id: number
  date: string // YYYY-MM-DD
  shop: string
  staff: string
  category: string
  count: number | null
  content: string
  time: string
  priority: number
  confirmer: string
  temperature: number
  visitors: number
  sales: number
  note: string
  updatedAt: string
}

export const SHOPS = ['渋谷店', '新宿店', '池袋店', '横浜店', '大宮店', '千葉店', '町田店', '立川店'] as const
export const CATEGORIES = ['引継ぎ', '事故', 'クレーム', '設備', '在庫', '連絡'] as const
const FAMILY = ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村', '小林', '加藤', '吉田', '山田']
const GIVEN = ['太郎', '花子', '一郎', '美咲', '健', '由美', '翔', '彩', '誠', '真由']
const CONTENTS = [
  '冷蔵ケース2番の温度が高め。業者に連絡済み',
  '釣銭準備金の不足(千円札)。翌朝に両替',
  'お客様から駐車場の照明について問い合わせ',
  'レジ3番のプリンタ紙詰まり。対応済み',
  '入荷遅れ: 牛乳 20 本。明日午前着',
  '清掃当番の交代(山本さん → 中村さん)',
  'POS の売上データ送信エラー。本部へ連絡',
  'クレーム: 商品の賞味期限切れ。返金対応',
  '自動ドアの開閉が遅い。点検を依頼',
  'アルバイト面接 15 時。店長が対応',
  '在庫棚卸し 21 時から',
  '防犯カメラ 4 番の映像が映らない',
]
const NOTES = ['', '', '', '要確認', '本部へ報告済み', '再発防止策を検討', '翌日フォロー']

function createRandom(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const pick = <T,>(r: () => number, v: readonly T[]): T => v[Math.floor(r() * v.length)]
const pad = (n: number) => String(n).padStart(2, '0')

export function createHandovers(count: number): Handover[] {
  const r = createRandom(20261207)
  const start = new Date(2026, 8, 1).getTime() // 2026-09-01
  const out: Handover[] = []
  for (let i = 0; i < count; i++) {
    const d = new Date(start + Math.floor(r() * 98) * 86400000) // 9/1 〜 12/7
    const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
    const blankContent = r() < 0.03
    const blankCount = r() < 0.04
    out.push({
      id: i + 1,
      date,
      shop: pick(r, SHOPS),
      staff: pick(r, FAMILY) + ' ' + pick(r, GIVEN),
      category: pick(r, CATEGORIES),
      count: blankCount ? null : Math.floor(r() * 30),
      content: blankContent ? '' : pick(r, CONTENTS),
      time: `${pad(6 + Math.floor(r() * 17))}:${pad(Math.floor(r() * 60))}`,
      priority: 1 + Math.floor(r() * 5),
      confirmer: pick(r, FAMILY),
      temperature: Math.round((5 + r() * 25) * 10) / 10,
      visitors: Math.floor(200 + r() * 1800),
      sales: Math.floor(100000 + r() * 1900000),
      note: pick(r, NOTES),
      updatedAt: `${date} ${pad(Math.floor(r() * 24))}:${pad(Math.floor(r() * 60))}`,
    })
  }
  return out
}
