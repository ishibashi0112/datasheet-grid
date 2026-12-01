// 業務の割り当て表のデータ(職員 150 人・部署ごとの業務マスタ・応援先)。乱数の種を固定して毎回同じデータにする。
import type { GridSelectEditorOption } from '@ishibashi0112/spreadsheet-grid-solid'

export type DeptId = 'nurse' | 'rehab' | 'pharm' | 'office'
export type Kubun = '常勤' | '非常勤' | '派遣'

export const DEPTS: { id: DeptId; name: string }[] = [
  { id: 'nurse', name: '看護部' },
  { id: 'rehab', name: 'リハビリ科' },
  { id: 'pharm', name: '薬剤部' },
  { id: 'office', name: '事務部' },
]
export const deptName = (id: DeptId) => DEPTS.find((d) => d.id === id)?.name ?? ''

export type Staff = {
  id: string
  name: string
  kana: string
  dept: DeptId
  kubun: Kubun
  wage: number
}

// 14 日分の列のキー
export const DAY_KEYS = ['d1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7', 'd8', 'd9', 'd10', 'd11', 'd12', 'd13', 'd14'] as const
export type DayKey = (typeof DAY_KEYS)[number]

export type Assignment = {
  id: number
  staffId: string | null
  dept: string
  kubun: string
  wage: number | null
  support: string | null
  supportName: string
  note: string
} & Record<DayKey, string | null>

function createRandom(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const SURNAMES: [string, string][] = [
  ['佐藤', 'さとう'], ['鈴木', 'すずき'], ['高橋', 'たかはし'], ['田中', 'たなか'], ['伊藤', 'いとう'],
  ['渡辺', 'わたなべ'], ['山本', 'やまもと'], ['中村', 'なかむら'], ['小林', 'こばやし'], ['加藤', 'かとう'],
  ['吉田', 'よしだ'], ['山田', 'やまだ'], ['佐々木', 'ささき'], ['山口', 'やまぐち'], ['松本', 'まつもと'],
  ['井上', 'いのうえ'], ['木村', 'きむら'], ['林', 'はやし'], ['斎藤', 'さいとう'], ['清水', 'しみず'],
  ['山崎', 'やまざき'], ['森', 'もり'], ['池田', 'いけだ'], ['橋本', 'はしもと'], ['阿部', 'あべ'],
  ['石川', 'いしかわ'], ['山下', 'やました'], ['中島', 'なかじま'], ['石井', 'いしい'], ['小川', 'おがわ'],
  ['前田', 'まえだ'], ['岡田', 'おかだ'], ['長谷川', 'はせがわ'], ['藤田', 'ふじた'], ['後藤', 'ごとう'],
  ['近藤', 'こんどう'], ['村上', 'むらかみ'], ['遠藤', 'えんどう'], ['青木', 'あおき'], ['坂本', 'さかもと'],
]
const GIVEN: [string, string][] = [
  ['太郎', 'たろう'], ['花子', 'はなこ'], ['健太', 'けんた'], ['美咲', 'みさき'], ['翔太', 'しょうた'],
  ['陽菜', 'ひな'], ['大輔', 'だいすけ'], ['由美', 'ゆみ'], ['誠', 'まこと'], ['恵', 'めぐみ'],
  ['直樹', 'なおき'], ['彩', 'あや'], ['拓也', 'たくや'], ['千尋', 'ちひろ'], ['浩二', 'こうじ'],
  ['真由美', 'まゆみ'], ['優', 'ゆう'], ['涼子', 'りょうこ'], ['和也', 'かずや'], ['智子', 'ともこ'],
]

const KUBUN_WAGE: Record<Kubun, number> = { 常勤: 2100, 非常勤: 1450, 派遣: 1800 }

export const STAFF: Staff[] = (() => {
  const random = createRandom(20261201)
  const list: Staff[] = []
  for (let i = 0; i < 150; i++) {
    const [sn, sk] = SURNAMES[Math.floor(random() * SURNAMES.length)]
    const [gn, gk] = GIVEN[Math.floor(random() * GIVEN.length)]
    const r = random()
    const dept: DeptId = r < 0.55 ? 'nurse' : r < 0.75 ? 'rehab' : r < 0.87 ? 'pharm' : 'office'
    const k = random()
    const kubun: Kubun = k < 0.6 ? '常勤' : k < 0.88 ? '非常勤' : '派遣'
    list.push({
      id: `E${String(i + 1).padStart(4, '0')}`,
      name: `${sn}　${gn}`, // 姓と名の間は全角の空白
      kana: `${sk} ${gk}`,
      dept,
      kubun,
      wage: KUBUN_WAGE[kubun] + Math.floor(random() * 6) * 50,
    })
  }
  return list
})()

export const staffById = new Map(STAFF.map((s) => [s.id, s]))

export const staffOptions: GridSelectEditorOption[] = STAFF.map((s) => ({
  value: s.id,
  label: s.name,
  description: `${s.id} ${deptName(s.dept)}`,
  searchText: s.kana,
  data: s,
}))

// ---- 業務マスタ ----
export type Task = { code: string; label: string; time: string; kana: string; dept: DeptId | 'common' }

const COMMON: Task[] = [
  { code: 'OFF', label: '休み', time: '', kana: 'やすみ', dept: 'common' },
  { code: 'PAID', label: '有休', time: '', kana: 'ゆうきゅう', dept: 'common' },
  { code: 'TRN', label: '研修', time: '09:00-17:00', kana: 'けんしゅう', dept: 'common' },
  { code: 'MTG', label: '会議', time: '13:00-15:00', kana: 'かいぎ', dept: 'common' },
]

const NURSE_SHIFTS: [string, string, string, string][] = [
  ['D', '日勤', '08:30-17:00', 'にっきん'],
  ['E', '早番', '07:00-15:30', 'はやばん'],
  ['L', '遅番', '11:00-19:30', 'おそばん'],
  ['S', '準夜', '16:00-00:30', 'じゅんや'],
  ['N', '深夜', '00:00-08:30', 'しんや'],
  ['Y', '夜勤', '16:30-09:00', 'やきん'],
]
const WARDS: [string, string, string][] = [
  ['3E', '3階東', 'さんかいひがし'],
  ['3W', '3階西', 'さんかいにし'],
  ['4E', '4階東', 'よんかいひがし'],
  ['4W', '4階西', 'よんかいにし'],
  ['5F', '5階', 'ごかい'],
  ['ICU', 'ICU', 'あいしーゆー'],
  ['OPD', '外来', 'がいらい'],
]

const nurseTasks: Task[] = NURSE_SHIFTS.flatMap(([sc, sl, time, sk]) =>
  WARDS.map(([wc, wl, wk]) => ({ code: `N-${sc}-${wc}`, label: `${sl} ${wl}`, time, kana: `${sk} ${wk}`, dept: 'nurse' as const })),
)

const rehabTasks: Task[] = [
  ['PT', '理学療法', 'りがくりょうほう'],
  ['OT', '作業療法', 'さぎょうりょうほう'],
  ['ST', '言語療法', 'げんごりょうほう'],
  ['HOME', '訪問リハ', 'ほうもんりは'],
].flatMap(([c, l, k]) =>
  [
    ['AM', '午前', '09:00-12:00', 'ごぜん'],
    ['PM', '午後', '13:00-17:00', 'ごご'],
    ['ALL', '終日', '09:00-17:00', 'しゅうじつ'],
  ].map(([pc, pl, time, pk]) => ({ code: `R-${c}-${pc}`, label: `${l}(${pl})`, time, kana: `${k} ${pk}`, dept: 'rehab' as const })),
)

const pharmTasks: Task[] = [
  ['DISP', '調剤', 'ちょうざい'],
  ['INJ', '注射調剤', 'ちゅうしゃちょうざい'],
  ['WARD', '病棟薬剤', 'びょうとうやくざい'],
  ['DI', 'DI 業務', 'でぃーあいぎょうむ'],
  ['DUTY', '当直', 'とうちょく'],
].flatMap(([c, l, k]) =>
  [
    ['M', '本館', 'ほんかん'],
    ['A', '別館', 'べっかん'],
  ].map(([pc, pl, pk]) => ({ code: `P-${c}-${pc}`, label: `${l}・${pl}`, time: c === 'DUTY' ? '17:00-09:00' : '08:30-17:15', kana: `${k} ${pk}`, dept: 'pharm' as const })),
)

const officeTasks: Task[] = [
  ['RCP', '受付', 'うけつけ'],
  ['ACC', '会計', 'かいけい'],
  ['MED', '医事', 'いじ'],
  ['TEL', '電話対応', 'でんわたいおう'],
  ['DOC', '書類作成', 'しょるいさくせい'],
].flatMap(([c, l, k]) =>
  [
    ['1F', '1F', 'いっかい'],
    ['2F', '2F', 'にかい'],
  ].map(([pc, pl, pk]) => ({ code: `O-${c}-${pc}`, label: `${l} ${pl}`, time: '08:30-17:15', kana: `${k} ${pk}`, dept: 'office' as const })),
)

export const TASKS_BY_DEPT: Record<DeptId, Task[]> = {
  nurse: [...nurseTasks, ...COMMON],
  rehab: [...rehabTasks, ...COMMON],
  pharm: [...pharmTasks, ...COMMON],
  office: [...officeTasks, ...COMMON],
}
export const ALL_TASKS: Task[] = [...nurseTasks, ...rehabTasks, ...pharmTasks, ...officeTasks, ...COMMON]
export const taskByCode = new Map(ALL_TASKS.map((t) => [t.code, t]))
export const taskLabel = (code: unknown) => (typeof code === 'string' ? taskByCode.get(code)?.label ?? code : '')

export const toTaskOption = (t: Task): GridSelectEditorOption => ({
  value: t.code,
  label: t.label,
  description: t.time,
  searchText: t.kana,
})

// ---- 割り当ての行 ----
export function createAssignments(): Assignment[] {
  const random = createRandom(7)
  const rows: Assignment[] = STAFF.map((s, i) => {
    const tasks = TASKS_BY_DEPT[s.dept]
    const row = {
      id: i + 1,
      staffId: s.id,
      dept: deptName(s.dept),
      kubun: s.kubun,
      wage: s.wage,
      support: null,
      supportName: '',
      note: '',
    } as Assignment
    for (const key of DAY_KEYS) {
      const r = random()
      row[key] = r < 0.15 ? null : r < 0.3 ? 'OFF' : tasks[Math.floor(random() * tasks.length)].code
    }
    return row
  })
  // 末尾に空の行(応援で入る人などを足すため)
  for (let i = 0; i < 10; i++) rows.push(createEmptyAssignment(151 + i))
  return rows
}

export function createEmptyAssignment(id: number): Assignment {
  const row = { id, staffId: null, dept: '', kubun: '', wage: null, support: null, supportName: '', note: '' } as Assignment
  for (const key of DAY_KEYS) row[key] = null
  return row
}

// 12/1(火) から 14 日
const WEEK = ['日', '月', '火', '水', '木', '金', '土']
export const dayTitle = (index: number) => {
  const date = new Date(2026, 11, 1 + index)
  return `${date.getMonth() + 1}/${date.getDate()}(${WEEK[date.getDay()]})`
}
