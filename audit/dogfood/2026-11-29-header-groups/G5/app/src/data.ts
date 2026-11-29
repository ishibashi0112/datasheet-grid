// 工程表のデータ(生成)。2027 年 1〜3 月の 13 週ぶんの週別工数を持つ。

export type Month = { key: 'jan' | 'feb' | 'mar'; title: string; weeks: string[] }

// 週の月曜日(列のキーは w20270104 のように日付から作る)
export const MONTHS: Month[] = [
  { key: 'jan', title: '2027年1月', weeks: ['2027-01-04', '2027-01-11', '2027-01-18', '2027-01-25'] },
  { key: 'feb', title: '2027年2月', weeks: ['2027-02-01', '2027-02-08', '2027-02-15', '2027-02-22'] },
  { key: 'mar', title: '2027年3月', weeks: ['2027-03-01', '2027-03-08', '2027-03-15', '2027-03-22', '2027-03-29'] },
]

export const weekKey = (date: string) => `w${date.replaceAll('-', '')}`
export const ALL_WEEKS = MONTHS.flatMap((m) => m.weeks)

export const STATUSES = ['未着手', '進行中', '完了', '保留'] as const
export const ASSIGNEES = ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村'] as const

export type Task = {
  id: string
  name: string
  assignee: string
  status: string
  planStart: string
  planEnd: string
  planHours: number | null
  actStart: string
  actEnd: string
  actHours: number | null
  note: string
  subtasks: { title: string; done: boolean }[]
  // 週別工数(w20270104 など)
  [week: `w${string}`]: number | null
}

const PHASES = ['要件定義', '基本設計', '詳細設計', '実装', '単体試験', '結合試験', '総合試験', '移行準備', '受入支援']
const TARGETS = ['見積画面', '受注API', '在庫連携', '請求書出力', '帳票', '権限管理', '監査ログ', 'バッチ', '通知', '検索']

// 乱数は毎回同じ値にする(スクショを比べやすく)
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

const addDays = (iso: string, days: number) => {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export function createTasks(count: number): Task[] {
  const rand = mulberry32(42)
  const tasks: Task[] = []
  for (let i = 0; i < count; i++) {
    const startWeek = Math.floor(rand() * 10)
    const len = 1 + Math.floor(rand() * 4)
    const planStart = ALL_WEEKS[startWeek]!
    const planEnd = addDays(ALL_WEEKS[Math.min(ALL_WEEKS.length - 1, startWeek + len - 1)]!, 4)
    const slip = Math.floor(rand() * 7) - 2
    const statusRoll = rand()
    const status = statusRoll < 0.3 ? '完了' : statusRoll < 0.7 ? '進行中' : statusRoll < 0.92 ? '未着手' : '保留'
    const task: Task = {
      id: `T-${String(i + 1).padStart(4, '0')}`,
      name: `${TARGETS[i % TARGETS.length]} ${PHASES[Math.floor(i / TARGETS.length) % PHASES.length]}`,
      assignee: ASSIGNEES[Math.floor(rand() * ASSIGNEES.length)]!,
      status,
      planStart,
      planEnd,
      planHours: 0,
      actStart: status === '未着手' ? '' : addDays(planStart, Math.max(0, slip)),
      actEnd: status === '完了' ? addDays(planEnd, slip) : '',
      actHours: 0,
      note: '',
      subtasks: Array.from({ length: 1 + Math.floor(rand() * 4) }, (_, k) => ({
        title: `手順 ${k + 1}`,
        done: rand() < 0.5,
      })),
    }
    let plan = 0
    let act = 0
    ALL_WEEKS.forEach((w, wi) => {
      const inPlan = wi >= startWeek && wi < startWeek + len
      const h = inPlan ? 4 + Math.floor(rand() * 20) : null
      task[weekKey(w) as `w${string}`] = h
      if (h !== null) {
        plan += h
        act += status === '未着手' ? 0 : Math.round(h * (0.8 + rand() * 0.5))
      }
    })
    task.planHours = plan
    task.actHours = status === '未着手' ? null : act
    tasks.push(task)
  }
  return tasks
}
