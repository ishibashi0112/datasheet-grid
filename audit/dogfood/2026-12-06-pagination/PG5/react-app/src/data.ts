// 予約のデータ(乱数の種を固定して、開くたびに同じデータ)
export type Reservation = {
  id: number
  code: string // 予約番号
  date: string // 'YYYY-MM-DD'
  slot: string // 'HH:mm'
  customer: string
  shop: string
  people: number | null
  memo: string
}

export const SHOPS = ['渋谷店', '新宿店', '池袋店', '横浜店', '吉祥寺店'] as const
export const SLOTS = ['11:30', '12:00', '12:30', '13:00', '17:30', '18:00', '18:30', '19:00', '19:30', '20:00']
const FAMILY = ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村', '小林', '加藤', '吉田', '山田', '佐々木', '山口', '松本', '井上', '木村', '林', '斎藤', '清水']
const GIVEN = ['太郎', '花子', '一郎', '美咲', '健太', '陽菜', '翔太', 'さくら', '大輔', '結衣', '直樹', '葵', '拓也', '七海', '亮']
const MEMOS = ['', '', '', '誕生日プレート', '窓側希望', 'アレルギー: えび', '子ども用の椅子 1 脚', '個室希望', 'ベビーカーあり', '記念日', '遅れる可能性あり', '喫煙席不可']

function createRandom(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const pick = <T,>(r: () => number, values: readonly T[]): T => values[Math.floor(r() * values.length)]

export function createReservations(count: number): Reservation[] {
  const r = createRandom(20261206)
  const out: Reservation[] = []
  for (let i = 0; i < count; i++) {
    const day = new Date(Date.UTC(2026, 11, 1 + Math.floor(r() * 62)))
    out.push({
      id: i + 1,
      code: `R-${String(260001 + i)}`,
      date: day.toISOString().slice(0, 10),
      slot: pick(r, SLOTS),
      customer: `${pick(r, FAMILY)} ${pick(r, GIVEN)}`,
      shop: pick(r, SHOPS),
      people: 1 + Math.floor(r() * 8),
      memo: pick(r, MEMOS),
    })
  }
  return out
}
