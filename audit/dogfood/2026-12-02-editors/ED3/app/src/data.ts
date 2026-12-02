// 課題の一覧のデータ(生成)。
import type { GridSelectEditorOption } from '@ishibashi0112/spreadsheet-grid'

export type Issue = {
  id: number
  code: string
  title: string
  status: string
  priority: string
  labels: string[]
  assignees: string[]
  reviewers: string[]
  due: string | null
  estimate: number | null
  milestone: string
  updatedAt: string | null
}

// 決まった乱数(毎回同じデータ)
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

const FAMILY: [string, string][] = [
  ['佐藤', 'さとう'], ['鈴木', 'すずき'], ['高橋', 'たかはし'], ['田中', 'たなか'], ['伊藤', 'いとう'],
  ['渡辺', 'わたなべ'], ['山本', 'やまもと'], ['中村', 'なかむら'], ['小林', 'こばやし'], ['加藤', 'かとう'],
  ['吉田', 'よしだ'], ['山田', 'やまだ'], ['佐々木', 'ささき'], ['山口', 'やまぐち'], ['松本', 'まつもと'],
  ['井上', 'いのうえ'], ['木村', 'きむら'], ['林', 'はやし'], ['斎藤', 'さいとう'], ['清水', 'しみず'],
]
const GIVEN: [string, string][] = [
  ['翔太', 'しょうた'], ['美咲', 'みさき'], ['大輔', 'だいすけ'], ['陽子', 'ようこ'], ['健', 'けん'],
  ['愛', 'あい'], ['拓也', 'たくや'], ['由美', 'ゆみ'], ['誠', 'まこと'], ['さくら', 'さくら'],
]

// 担当 / レビュアーの候補(200 人)
export const STAFF: GridSelectEditorOption[] = (() => {
  const list: GridSelectEditorOption[] = []
  let n = 0
  for (const [g, gk] of GIVEN) {
    for (const [f, fk] of FAMILY) {
      n += 1
      const id = `u${String(n).padStart(3, '0')}`
      list.push({ value: id, label: `${f} ${g}`, description: id, searchText: `${fk}${gk}` })
    }
  }
  return list
})()

// ラベル(12 種)。名前に「、」や「,」が入った候補も入れる
export const LABELS: GridSelectEditorOption[] = [
  { value: 'bug', label: 'バグ' },
  { value: 'feature', label: '機能追加' },
  { value: 'ui', label: 'UI' },
  { value: 'perf', label: '性能' },
  { value: 'docs', label: 'ドキュメント' },
  { value: 'security', label: 'セキュリティ' },
  { value: 'design-review', label: '設計、レビュー待ち' },
  { value: 'i18n', label: 'i18n, l10n' },
  { value: 'infra', label: 'インフラ' },
  { value: 'test', label: 'テスト' },
  { value: 'urgent', label: '緊急' },
  { value: 'good-first', label: '初心者向け' },
]

export const STATUSES: GridSelectEditorOption[] = [
  { value: 'todo', label: '未着手' },
  { value: 'doing', label: '進行中' },
  { value: 'review', label: 'レビュー中' },
  { value: 'done', label: '完了' },
  { value: 'hold', label: '保留' },
]

export const PRIORITIES: GridSelectEditorOption[] = [
  { value: 'P0', label: 'P0 最優先' },
  { value: 'P1', label: 'P1 高' },
  { value: 'P2', label: 'P2 中' },
  { value: 'P3', label: 'P3 低' },
]

export const MILESTONES = ['2026.12', '2027.01', '2027.02', '2027.03', '未定']

const TITLE_A = ['ログイン画面', '検索結果', '請求書の出力', 'ダッシュボード', '通知設定', '一覧の並べ替え', 'CSV 取り込み', 'ユーザー招待', '権限の設定', '支払い画面', 'API のレート制限', 'モバイル表示']
const TITLE_B = ['が遅い', 'で落ちる', 'の文言を直す', 'を追加する', 'のレイアウト崩れ', 'に英語を足す', 'のテストを書く', 'を作り直す', 'で値が消える', 'の権限が効かない']

function pick<T>(rand: () => number, list: readonly T[]): T {
  return list[Math.floor(rand() * list.length)]!
}

function pickSome(rand: () => number, list: readonly GridSelectEditorOption[], max: number): string[] {
  const count = Math.floor(rand() * (max + 1))
  const set = new Set<string>()
  for (let i = 0; i < count; i++) set.add(pick(rand, list).value)
  // 候補の並びにそろえておく
  return list.filter((o) => set.has(o.value)).map((o) => o.value)
}

const pad = (n: number) => String(n).padStart(2, '0')

export function createIssues(count: number): Issue[] {
  const rand = mulberry32(20261202)
  const base = Date.UTC(2026, 10, 1)
  const rows: Issue[] = []
  for (let i = 0; i < count; i++) {
    const id = i + 1
    const dueOffset = Math.floor(rand() * 120) - 30
    const due = rand() < 0.15 ? null : new Date(base + dueOffset * 86400000)
    const up = new Date(base + Math.floor(rand() * 30 * 24 * 60) * 60000)
    const labels = pickSome(rand, LABELS, 4)
    // 候補に無い値が入った行(昔のラベル)
    if (i % 997 === 0) labels.push('legacy-wontfix')
    rows.push({
      id,
      code: `ISS-${String(id).padStart(5, '0')}`,
      title: `${pick(rand, TITLE_A)}${pick(rand, TITLE_B)}`,
      status: pick(rand, STATUSES).value,
      priority: pick(rand, PRIORITIES).value,
      labels,
      assignees: pickSome(rand, STAFF, 3),
      reviewers: pickSome(rand, STAFF, 2),
      due: due ? `${due.getUTCFullYear()}-${pad(due.getUTCMonth() + 1)}-${pad(due.getUTCDate())}` : null,
      estimate: rand() < 0.1 ? null : Math.round(rand() * 40) / 2,
      milestone: pick(rand, MILESTONES),
      updatedAt: `${up.getUTCFullYear()}-${pad(up.getUTCMonth() + 1)}-${pad(up.getUTCDate())}T${pad(up.getUTCHours())}:${pad(up.getUTCMinutes())}`,
    })
  }
  return rows
}
