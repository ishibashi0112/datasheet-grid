// 擬似のサーバー。ブラウザの中に 100,000 件の顧客とメモを持ち、遅延と失敗を入れて返す。
//   実際のアプリではここが fetch になる。
import type {
  ColumnFilterValue,
  GridCellNote,
  GridCellNoteChange,
  ServerSideQuery,
  ServerSideRowUpdate,
} from '@ishibashi0112/spreadsheet-grid'

export type Customer = {
  id: number
  code: string
  name: string
  kana: string
  region: string
  rank: string
  owner: string
  creditLimit: number | null
  lastOrderAt: string | null
  email: string
  phone: string
  memo: string
}

export const TOTAL_CUSTOMERS = 100_000
export const REGIONS = ['北海道', '東北', '関東', '中部', '近畿', '中国', '四国', '九州']
export const RANKS = ['S', 'A', 'B', 'C']
export const OWNERS = ['佐藤 花子', '鈴木 一郎', '高橋 美咲', '田中 健太', '伊藤 由美', '渡辺 翔']

const FAMILY = ['山田', '鈴木', '佐藤', '田中', '高橋', '伊藤', '渡辺', '中村', '小林', '加藤', '吉田', '山本']
const FAMILY_KANA = ['ヤマダ', 'スズキ', 'サトウ', 'タナカ', 'タカハシ', 'イトウ', 'ワタナベ', 'ナカムラ', 'コバヤシ', 'カトウ', 'ヨシダ', 'ヤマモト']
const KIND = ['商事', '物産', '工業', '電機', '製作所', '商店', '興業', '流通', '建設', '食品']
const KIND_KANA = ['ショウジ', 'ブッサン', 'コウギョウ', 'デンキ', 'セイサクショ', 'ショウテン', 'コウギョウ', 'リュウツウ', 'ケンセツ', 'ショクヒン']
const MEMO = ['', '', '', '月末締め', '請求書は郵送', '担当者交代あり', '年末は休業', '']

function createRandom(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const random = createRandom(20261207)
const pickIndex = (n: number) => Math.floor(random() * n)

const customers: Customer[] = Array.from({ length: TOTAL_CUSTOMERS }, (_, index) => {
  const f = pickIndex(FAMILY.length)
  const k = pickIndex(KIND.length)
  const id = index + 1
  return {
    id,
    code: `C-${String(id).padStart(6, '0')}`,
    name: `${FAMILY[f]}${KIND[k]}`,
    kana: `${FAMILY_KANA[f]}${KIND_KANA[k]}`,
    region: REGIONS[pickIndex(REGIONS.length)],
    rank: RANKS[pickIndex(RANKS.length)],
    owner: OWNERS[pickIndex(OWNERS.length)],
    creditLimit: random() < 0.05 ? 0 : (1 + pickIndex(500)) * 10_000,
    lastOrderAt:
      random() < 0.03
        ? null
        : `2026-${String(1 + pickIndex(12)).padStart(2, '0')}-${String(1 + pickIndex(28)).padStart(2, '0')}`,
    email: `info${id}@example.co.jp`,
    phone: `03-${String(1000 + pickIndex(9000))}-${String(1000 + pickIndex(9000))}`,
    memo: MEMO[pickIndex(MEMO.length)],
  }
})

// サーバーに置いたメモ(行のキー × 列のキー)。見えていない行のメモも入る。
const NOTE_COLUMNS = ['name', 'creditLimit', 'memo', 'owner']
let serverNotes: GridCellNote[] = []
{
  const seen = new Set<string>()
  const add = (note: GridCellNote) => {
    const key = `${note.rowKey}\u0000${note.columnKey}`
    if (seen.has(key)) return
    seen.add(key)
    serverNotes.push(note)
  }
  // 先頭の方にもいくつか置く(画面で見えるように)
  add({ rowKey: 2, columnKey: 'name', text: '代表者が 4 月に交代。\n新しい代表: 山田 太郎' })
  add({ rowKey: 3, columnKey: 'creditLimit', text: '【システム】与信の審査中です', readOnly: true })
  add({ rowKey: 5, columnKey: 'memo', text: '電話は午前中のみ' })
  add({ rowKey: 90_000, columnKey: 'name', text: '遠くの行のメモ(90,000)' })
  add({ rowKey: 99_999, columnKey: 'memo', text: '最後の方の行のメモ' })
  for (let i = 0; i < 1500; i += 1) {
    const rowKey = 1 + pickIndex(TOTAL_CUSTOMERS)
    const columnKey = NOTE_COLUMNS[pickIndex(NOTE_COLUMNS.length)]
    const readOnly = random() < 0.1
    add({
      rowKey,
      columnKey,
      text: readOnly ? '【システム】反社チェック済み' : `打ち合わせメモ ${i + 1}`,
      ...(readOnly ? { readOnly: true } : {}),
    })
  }
}

// ---- 遅延と失敗の設定(画面とテストから変える) ----
export const serverControls = {
  minDelay: 300,
  maxDelay: 800,
  failRate: 0.1, // 10 回に 1 回失敗
  forceFailNextRead: 0, // 次の n 回の読み込みを失敗させる
  forceFailNextWrite: 0, // 次の n 回の行の保存を失敗させる
  forceFailNextNote: 0, // 次の n 回のメモの保存を失敗させる
  forceOkNext: false,
  noteDelay: null as number | null, // メモの保存の遅延を固定
  writeDelay: null as number | null,
}

export type ServerLogEntry =
  | { type: 'getRows'; at: number; startIndex: number; endIndex: number; query: ServerSideQuery; result: 'ok' | 'fail' | 'abort'; total?: number }
  | { type: 'updateRows'; at: number; updates: { rowKey: unknown; changes: unknown }[]; result: 'ok' | 'fail' }
  | { type: 'saveNote'; at: number; change: GridCellNoteChange; result: 'ok' | 'fail' }

export const serverLog: ServerLogEntry[] = []

const delay = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms)
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer)
        reject(signal.reason)
      },
      { once: true },
    )
  })

const randomDelay = () => serverControls.minDelay + Math.random() * (serverControls.maxDelay - serverControls.minDelay)

function shouldFail(kind: 'read' | 'write' | 'note'): boolean {
  if (kind === 'read' && serverControls.forceFailNextRead > 0) {
    serverControls.forceFailNextRead -= 1
    return true
  }
  if (kind === 'write' && serverControls.forceFailNextWrite > 0) {
    serverControls.forceFailNextWrite -= 1
    return true
  }
  if (kind === 'note' && serverControls.forceFailNextNote > 0) {
    serverControls.forceFailNextNote -= 1
    return true
  }
  return Math.random() < serverControls.failRate
}

// ---- 絞り込みと並べ替え(サーバーの WHERE / ORDER BY の代わり) ----
const isBlank = (value: unknown) => value === null || value === undefined || value === ''

function matchText(value: unknown, mode: string | undefined, needle: string): boolean {
  const s = String(value ?? '').toLowerCase()
  const v = needle.toLowerCase()
  switch (mode) {
    case 'equals':
      return s === v
    case 'startsWith':
      return s.startsWith(v)
    case 'endsWith':
      return s.endsWith(v)
    case 'blank':
      return isBlank(value)
    case 'notBlank':
      return !isBlank(value)
    default:
      return s.includes(v)
  }
}

type ParsedNumber =
  | { mode: 'comparison'; operator: '>' | '>=' | '<' | '<=' | '=' | '!='; value: number }
  | { mode: 'range'; min: number; max: number }
  | { mode: 'blank' }
  | { mode: 'notBlank' }

function matchNumber(value: unknown, parsed: ParsedNumber): boolean {
  if (parsed.mode === 'blank') return isBlank(value)
  if (parsed.mode === 'notBlank') return !isBlank(value)
  if (isBlank(value)) return false
  const num = Number(value)
  if (parsed.mode === 'range') return num >= parsed.min && num <= parsed.max
  switch (parsed.operator) {
    case '>':
      return num > parsed.value
    case '>=':
      return num >= parsed.value
    case '<':
      return num < parsed.value
    case '<=':
      return num <= parsed.value
    case '=':
      return num === parsed.value
    case '!=':
      return num !== parsed.value
  }
}

export const unknownFilters: string[] = []

function matchFilter(value: unknown, filter: ColumnFilterValue): boolean {
  switch (filter.kind) {
    case 'text':
    case 'date': {
      const first = matchText(value, filter.mode, filter.value)
      if (!filter.second) return first
      const c = filter.second.condition as { mode: string; value?: string }
      const second = matchText(value, c.mode, c.value ?? '')
      return filter.second.join === 'and' ? first && second : first || second
    }
    case 'set': {
      const hit = filter.values.includes(String(value ?? ''))
      return filter.mode === 'exclude' ? !hit : hit
    }
    case 'select':
      return String(value ?? '') === String(filter.value)
    case 'number': {
      const parsed = filter.parsed as ParsedNumber | null
      if (parsed === null) return String(value ?? '').includes(filter.raw)
      const first = matchNumber(value, parsed)
      if (!filter.second) return first
      const second = matchNumber(value, filter.second.condition as ParsedNumber)
      return filter.second.join === 'and' ? first && second : first || second
    }
    default:
      unknownFilters.push(JSON.stringify(filter))
      return true
  }
}

const collator = new Intl.Collator('ja')

function applyQuery(query: ServerSideQuery): Customer[] {
  let result = customers
  const globalText = query.globalText?.toLowerCase()
  if (globalText) {
    result = result.filter((c) => Object.values(c).some((v) => String(v ?? '').toLowerCase().includes(globalText)))
  }
  for (const [key, filter] of Object.entries(query.columnFilters ?? {})) {
    result = result.filter((c) => matchFilter(c[key as keyof Customer], filter))
  }
  const sort = query.sort ?? []
  if (sort.length > 0) {
    result = [...result].sort((a, b) => {
      for (const { columnKey, direction } of sort) {
        const av = a[columnKey as keyof Customer]
        const bv = b[columnKey as keyof Customer]
        // 空は昇順・降順とも末尾(グリッドの clientSide と同じ)
        if (isBlank(av) && isBlank(bv)) continue
        if (isBlank(av)) return 1
        if (isBlank(bv)) return -1
        const diff = typeof av === 'number' && typeof bv === 'number' ? av - bv : collator.compare(String(av), String(bv))
        if (diff !== 0) return direction === 'desc' ? -diff : diff
      }
      return a.id - b.id
    })
  }
  return result
}

let lastQueryKey: string | null = null
let lastResult: Customer[] = []

export async function fetchCustomers(params: {
  startIndex: number
  endIndex: number
  query: ServerSideQuery
  signal: AbortSignal
}): Promise<{ rows: Customer[]; totalRowCount: number }> {
  const at = performance.now()
  try {
    await delay(randomDelay(), params.signal)
  } catch (error) {
    serverLog.push({ type: 'getRows', at, startIndex: params.startIndex, endIndex: params.endIndex, query: params.query, result: 'abort' })
    throw error
  }
  if (shouldFail('read')) {
    serverLog.push({ type: 'getRows', at, startIndex: params.startIndex, endIndex: params.endIndex, query: params.query, result: 'fail' })
    throw new Error('サーバーの応答がありません(擬似の失敗)')
  }
  const queryKey = JSON.stringify(params.query)
  if (queryKey !== lastQueryKey) {
    lastResult = applyQuery(params.query)
    lastQueryKey = queryKey
  }
  serverLog.push({
    type: 'getRows',
    at,
    startIndex: params.startIndex,
    endIndex: params.endIndex,
    query: params.query,
    result: 'ok',
    total: lastResult.length,
  })
  // 返す行は写し(グリッドが持つ行とサーバーの行を分ける)
  return {
    rows: lastResult.slice(params.startIndex, params.endIndex).map((row) => ({ ...row })),
    totalRowCount: lastResult.length,
  }
}

export async function saveCustomers(updates: readonly ServerSideRowUpdate<Customer>[]): Promise<void> {
  const at = performance.now()
  await delay(serverControls.writeDelay ?? randomDelay())
  const fail = serverControls.forceOkNext ? false : shouldFail('write')
  serverLog.push({
    type: 'updateRows',
    at,
    updates: updates.map((u) => ({ rowKey: u.rowKey, changes: u.changes })),
    result: fail ? 'fail' : 'ok',
  })
  if (fail) throw new Error('保存に失敗しました(擬似の失敗)')
  for (const update of updates) {
    const row = update.row
    customers[row.id - 1] = { ...row }
  }
  lastQueryKey = null
}

export async function fetchNotes(): Promise<GridCellNote[]> {
  await delay(randomDelay())
  return serverNotes.map((note) => ({ ...note }))
}

export async function saveNote(change: GridCellNoteChange): Promise<void> {
  const at = performance.now()
  await delay(serverControls.noteDelay ?? randomDelay())
  const fail = shouldFail('note')
  serverLog.push({ type: 'saveNote', at, change, result: fail ? 'fail' : 'ok' })
  if (fail) throw new Error('メモの保存に失敗しました(擬似の失敗)')
  const sameCell = (n: GridCellNote) => n.rowKey === change.rowKey && n.columnKey === change.columnKey
  serverNotes = serverNotes.filter((n) => !sameCell(n))
  if (change.note) serverNotes.push({ ...change.note })
}

export function getServerCustomer(id: number): Customer | undefined {
  return customers[id - 1]
}

export function getServerNotes(): GridCellNote[] {
  return serverNotes
}
