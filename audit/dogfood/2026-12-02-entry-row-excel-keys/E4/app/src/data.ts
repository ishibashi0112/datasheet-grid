// 勤怠の打刻表のデータ(社員 × 日)

export type Attendance = {
  id: string
  date: string | null // 'YYYY-MM-DD'
  employee: string | null // 社員コード
  clockIn: string // 'HH:mm'
  clockOut: string // 'HH:mm'
  breakMin: number | null // 休憩(分)
  kind: string | null
  note: string
}

export const EMPLOYEES = [
  { value: 'E001', label: '佐藤 健太' },
  { value: 'E002', label: '鈴木 美咲' },
  { value: 'E003', label: '高橋 翔' },
  { value: 'E004', label: '田中 陽菜' },
  { value: 'E005', label: '伊藤 大輔' },
  { value: 'E006', label: '渡辺 さくら' },
  { value: 'E007', label: '山本 拓海' },
  { value: 'E008', label: '中村 結衣' },
  { value: 'E009', label: '小林 悠真' },
  { value: 'E010', label: '加藤 芽依' },
]

export const KINDS = ['出勤', '在宅', '有休', '欠勤', '休日出勤', '午前休', '午後休'].map((k) => ({ value: k, label: k }))

const pad = (n: number) => String(n).padStart(2, '0')

function addDays(base: Date, days: number): string {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + days)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

// 決まった乱数(毎回同じデータ)
function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const NOTES = ['', '', '', '', '電車遅延のため 10 分遅れ', '客先訪問(直行)', '健康診断', '研修\n午後は社内', '打刻忘れ(申請済み)']

export function createAttendanceRows(count = 2000): Attendance[] {
  const rand = mulberry32(20261101)
  const start = new Date(2026, 5, 1)
  const rows: Attendance[] = []
  for (let i = 0; i < count; i++) {
    const day = Math.floor(i / EMPLOYEES.length)
    const emp = EMPLOYEES[i % EMPLOYEES.length]
    const r = rand()
    const kind = r < 0.7 ? '出勤' : r < 0.85 ? '在宅' : r < 0.93 ? '有休' : r < 0.97 ? '午前休' : '欠勤'
    const working = kind === '出勤' || kind === '在宅' || kind === '午前休'
    const inH = kind === '午前休' ? 13 : 8 + Math.floor(rand() * 2)
    const inM = Math.floor(rand() * 60)
    const outH = 17 + Math.floor(rand() * 4)
    const outM = Math.floor(rand() * 60)
    rows.push({
      id: `att-${String(i + 1).padStart(6, '0')}`,
      date: addDays(start, day),
      employee: emp.value,
      clockIn: working ? `${pad(inH)}:${pad(inM)}` : '',
      clockOut: working ? `${pad(outH)}:${pad(outM)}` : '',
      breakMin: working ? (kind === '午前休' ? 0 : 60) : null,
      kind,
      note: NOTES[Math.floor(rand() * NOTES.length)],
    })
  }
  return rows
}
