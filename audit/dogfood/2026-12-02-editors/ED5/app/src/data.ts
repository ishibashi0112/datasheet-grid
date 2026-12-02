// 会議室の予約のサンプルデータ(乱数の種を固定して毎回同じデータにする)
import type { GridSelectEditorOption } from '@ishibashi0112/spreadsheet-grid-solid'

export type Kind = '通常' | '来客' | '定例' | '弁当' | 'オンライン' | '片付け' | '仮押さえ' | '下見'

export type Booking = {
  id: string
  no: string
  title: string
  date: string | null // 'YYYY-MM-DD'
  start: string | null // 'HH:mm'
  end: string | null // 'HH:mm'
  room: string | null
  attendees: string[]
  equipment: string[]
  createdAt: string | null // 'YYYY-MM-DDTHH:mm'
  kind: Kind
  // 種別ごとの値(来客 = 受付の手配の配列 / 定例 = 毎週か / 弁当 = 個数 / オンライン = ツール / 片付け = 時刻 / 仮押さえ = 期限の日時 / 下見 = 日付 / 通常 = メモ)
  detail: string | number | boolean | string[] | null
}

export const KINDS: readonly Kind[] = ['通常', '来客', '定例', '弁当', 'オンライン', '片付け', '仮押さえ', '下見']

export const ROOM_OPTIONS: GridSelectEditorOption[] = [
  { value: 'A', label: '会議室A(6名)' },
  { value: 'B', label: '会議室B(10名)' },
  { value: 'C', label: '会議室C(20名)' },
  { value: 'D', label: '応接室' },
  { value: 'E', label: '大会議室' },
  { value: 'F', label: '集中ブース' },
]

export const EQUIPMENT_OPTIONS: GridSelectEditorOption[] = [
  { value: 'projector', label: 'プロジェクター' },
  { value: 'whiteboard', label: 'ホワイトボード' },
  { value: 'tv', label: 'テレビ会議' },
  { value: 'mic', label: 'マイク' },
  { value: 'cable', label: '延長コード' },
  { value: 'pointer', label: 'ポインター' },
]

export const GUEST_OPTIONS: GridSelectEditorOption[] = [
  { value: 'reception', label: '受付案内' },
  { value: 'parking', label: '駐車場' },
  { value: 'badge', label: '入館証' },
  { value: 'tea', label: 'お茶' },
]

export const ONLINE_OPTIONS: GridSelectEditorOption[] = [
  { value: 'zoom', label: 'Zoom' },
  { value: 'teams', label: 'Teams' },
  { value: 'meet', label: 'Google Meet' },
]

const FAMILY = [
  ['佐藤', 'さとう'], ['鈴木', 'すずき'], ['高橋', 'たかはし'], ['田中', 'たなか'], ['伊藤', 'いとう'],
  ['渡辺', 'わたなべ'], ['山本', 'やまもと'], ['中村', 'なかむら'], ['小林', 'こばやし'], ['加藤', 'かとう'],
  ['吉田', 'よしだ'], ['山田', 'やまだ'], ['佐々木', 'ささき'], ['山口', 'やまぐち'], ['松本', 'まつもと'],
  ['井上', 'いのうえ'], ['木村', 'きむら'], ['林', 'はやし'], ['斎藤', 'さいとう'], ['清水', 'しみず'],
] as const
const GIVEN = [
  ['太郎', 'たろう'], ['花子', 'はなこ'], ['翔', 'しょう'], ['美咲', 'みさき'], ['健', 'けん'],
  ['陽菜', 'ひな'], ['大輔', 'だいすけ'], ['愛', 'あい'], ['拓也', 'たくや'], ['結衣', 'ゆい'],
] as const
const DEPTS = ['営業部', '開発部', '総務部', '人事部', '経理部']

// 参加者の候補 200 人
export const PEOPLE_OPTIONS: GridSelectEditorOption[] = Array.from({ length: 200 }, (_, i) => {
  const [f, fk] = FAMILY[i % FAMILY.length]!
  const [g, gk] = GIVEN[Math.floor(i / FAMILY.length) % GIVEN.length]!
  return {
    value: `u${String(i + 1).padStart(3, '0')}`,
    label: `${f} ${g}`,
    description: DEPTS[i % DEPTS.length],
    searchText: `${fk}${gk}`,
  }
})

function createRandom(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const pick = <T,>(random: () => number, values: readonly T[]): T => values[Math.floor(random() * values.length)]!
const pad = (n: number) => String(n).padStart(2, '0')

const TITLES = ['定例ミーティング', '週次報告', '採用面接', '商談', '企画会議', '1on1', '研修', '設計レビュー', '朝会', '取引先来訪']

function pickSome(random: () => number, options: GridSelectEditorOption[], max: number): string[] {
  const count = Math.floor(random() * (max + 1))
  const set = new Set<string>()
  for (let i = 0; i < count; i++) set.add(pick(random, options).value as string)
  // 候補の順にそろえておく(グリッドと同じ並び)
  return options.map((o) => o.value as string).filter((v) => set.has(v))
}

export function createDetail(kind: Kind, random: () => number): Booking['detail'] {
  switch (kind) {
    case '来客':
      return pickSome(random, GUEST_OPTIONS, 3)
    case '定例':
      return random() < 0.5
    case '弁当':
      return 1 + Math.floor(random() * 20)
    case 'オンライン':
      return pick(random, ONLINE_OPTIONS).value as string
    case '片付け':
      return `${pad(17 + Math.floor(random() * 3))}:${pad(Math.floor(random() * 4) * 15)}`
    case '仮押さえ':
      return `2026-12-${pad(1 + Math.floor(random() * 20))}T${pad(9 + Math.floor(random() * 9))}:00`
    case '下見':
      return `2026-12-${pad(1 + Math.floor(random() * 28))}`
    default:
      return random() < 0.3 ? 'プロジェクター要確認' : ''
  }
}

export function createBooking(index: number, random: () => number): Booking {
  const kind = pick(random, KINDS)
  const startHour = 9 + Math.floor(random() * 8)
  const startMin = Math.floor(random() * 4) * 15
  const lengthMin = 30 + Math.floor(random() * 6) * 15
  const endTotal = startHour * 60 + startMin + lengthMin
  return {
    id: `b${index + 1}`,
    no: `R-${String(index + 1).padStart(5, '0')}`,
    title: pick(random, TITLES),
    date: `2026-12-${pad(1 + Math.floor(random() * 28))}`,
    start: `${pad(startHour)}:${pad(startMin)}`,
    end: `${pad(Math.floor(endTotal / 60))}:${pad(endTotal % 60)}`,
    room: pick(random, ROOM_OPTIONS).value as string,
    attendees: pickSome(random, PEOPLE_OPTIONS, 4),
    equipment: pickSome(random, EQUIPMENT_OPTIONS, 3),
    createdAt: `2026-11-${pad(1 + Math.floor(random() * 30))}T${pad(8 + Math.floor(random() * 10))}:${pad(Math.floor(random() * 60))}`,
    kind,
    detail: createDetail(kind, random),
  }
}

export function createBookings(count: number): Booking[] {
  const random = createRandom(20261202)
  return Array.from({ length: count }, (_, i) => createBooking(i, random))
}

let nextId = 100000
export function createEmptyBooking(): Booking {
  nextId += 1
  return {
    id: `n${nextId}`,
    no: '',
    title: '',
    date: null,
    start: null,
    end: null,
    room: null,
    attendees: [],
    equipment: [],
    createdAt: null,
    kind: '通常',
    detail: '',
  }
}
