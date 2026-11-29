// シフト表のデータ。乱数の種を固定して、開くたびに同じデータになるようにしています。
export type Shift = '早' | '遅' | '夜' | '休'
export const SHIFTS: readonly Shift[] = ['早', '遅', '夜', '休']

export type DayKey = `d${number}`

export type StaffRow = {
  id: number
  /** どの月の行か(保存先を行から決めるため) */
  ym: string
  name: string
  dept: string
} & { [K in DayKey]?: Shift | '' }

export type MonthInfo = {
  ym: string // '2026-11'
  year: number
  month: number // 1-12
  days: number
}

export const MONTHS: MonthInfo[] = ['2026-10', '2026-11', '2026-12', '2027-01', '2027-02'].map((ym) => {
  const [y, m] = ym.split('-').map(Number)
  return { ym, year: y, month: m, days: new Date(y, m, 0).getDate() }
})

export const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土']

export function weekdayOf(info: MonthInfo, day: number) {
  return new Date(info.year, info.month - 1, day).getDay()
}

/** 月曜はじまりで週に分ける */
export function weeksOf(info: MonthInfo): number[][] {
  const weeks: number[][] = []
  let current: number[] = []
  for (let d = 1; d <= info.days; d++) {
    if (weekdayOf(info, d) === 1 && current.length > 0) {
      weeks.push(current)
      current = []
    }
    current.push(d)
  }
  if (current.length > 0) weeks.push(current)
  return weeks
}

const FAMILY = ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村', '小林', '加藤', '吉田', '山田', '佐々木', '山口', '松本']
const GIVEN = ['陽菜', '結衣', '美咲', '花子', '大輔', '翔太', '健太', '彩', '真由', '直樹']
export const DEPTS = ['内科病棟', '外科病棟', 'ICU', '救急外来', '小児科']

function createRandom(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function pickShift(r: number): Shift {
  if (r < 0.3) return '早'
  if (r < 0.55) return '遅'
  if (r < 0.7) return '夜'
  return '休'
}

export function createStaffRows(info: MonthInfo, count = 150): StaffRow[] {
  const random = createRandom(20261129 + info.year * 13 + info.month)
  return Array.from({ length: count }, (_, i) => {
    const row: StaffRow = {
      id: i + 1,
      ym: info.ym,
      name: `${FAMILY[i % FAMILY.length]} ${GIVEN[Math.floor(i / FAMILY.length) % GIVEN.length]}`,
      dept: DEPTS[i % DEPTS.length],
    }
    for (let d = 1; d <= info.days; d++) {
      row[`d${d}`] = pickShift(random())
    }
    return row
  })
}
