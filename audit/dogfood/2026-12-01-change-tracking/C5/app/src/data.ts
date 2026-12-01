// シフト表のデータ。職員 300 人 × 2026 年 12 月の 31 日。乱数の種を固定して、開くたびに同じデータにする。

export type ShiftCode = 'D' | 'E' | 'L' | 'N' | 'A' | 'O' | 'P'

export const SHIFT_LABELS: Record<ShiftCode, string> = {
  D: '日',
  E: '早',
  L: '遅',
  N: '夜',
  A: '明',
  O: '休',
  P: '有',
}

export const SHIFT_CODES = Object.keys(SHIFT_LABELS) as ShiftCode[]

export const DAYS = Array.from({ length: 31 }, (_, i) => i + 1)
export type DayKey = `d${number}`

export type Staff = {
  id: number
  code: string
  name: string
  dept: string
  employment: string
  nightOk: boolean
  note: string
} & Record<DayKey, ShiftCode | null>

export const DEPTS = ['3階東病棟', '3階西病棟', '4階病棟', '外来', '救急外来', '手術室', 'ICU']
export const EMPLOYMENTS = ['常勤', '非常勤', 'パート']

const FAMILY = ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村', '小林', '加藤', '吉田', '山田', '佐々木', '山口', '松本', '井上', '木村', '林', '斎藤', '清水']
const GIVEN = ['美咲', '陽菜', '結衣', '葵', 'さくら', '翔太', '大輔', '健一', '由美', '真由美', '恵子', '直樹', '拓也', '彩花', '千尋', 'ひかり', '亮', '舞', '和也', '優子']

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

export function createStaff(id: number): Staff {
  const random = createRandom(id * 7919)
  const nightOk = random() > 0.3
  const row: Record<string, unknown> = {
    id,
    code: `N${String(id).padStart(4, '0')}`,
    name: `${pick(random, FAMILY)} ${pick(random, GIVEN)}`,
    dept: pick(random, DEPTS),
    employment: pick(random, EMPLOYMENTS),
    nightOk,
    note: random() > 0.85 ? '育児短時間' : '',
  }
  let prev: ShiftCode | null = null
  for (const day of DAYS) {
    let code: ShiftCode | null
    if (prev === 'N') code = 'A'
    else if (prev === 'A') code = 'O'
    else {
      const r = random()
      if (r < 0.05) code = null
      else if (r < 0.4) code = 'D'
      else if (r < 0.52) code = 'E'
      else if (r < 0.64) code = 'L'
      else if (r < 0.74 && nightOk) code = 'N'
      else if (r < 0.95) code = 'O'
      else code = 'P'
    }
    row[`d${day}`] = code
    prev = code
  }
  return row as Staff
}

export const createStaffList = (count: number) => Array.from({ length: count }, (_, i) => createStaff(i + 1))

// 2026 年 12 月 1 日は火曜日
const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土']
export const weekdayOf = (day: number) => WEEKDAYS[(day + 1) % 7]
