// サーバーの代わり。query.columnFilters を SQL の WHERE の文に組み立て(画面に出す)、
// 同じ条件で行を絞って返す。遅延 300〜800ms、10 回に 1 回失敗。
import type {
  ColumnFilterValue,
  GetFilterOptionsResult,
  ParsedDateFilter,
  ParsedNumberFilter,
  ParsedTextFilter,
  ServerSideQuery,
} from '@ishibashi0112/spreadsheet-grid'
import { ALL_CITIES, generateCustomers, type Customer } from './data'

const customers: Customer[] = generateCustomers()

// ---- SQL の断片と、同じ意味の判定を一緒に作る ----
type Cond = { sql: string; test: (row: Customer) => boolean }

const q = (s: string) => `'${s.replace(/'/g, "''")}'`
const likeEscape = (s: string) => s.replace(/[\\%_]/g, (m) => `\\${m}`)
const isBlank = (v: unknown) => v === null || v === undefined || v === ''
const cell = (row: Customer, column: string): unknown => row[column as keyof Customer]
const str = (v: unknown) => (v === null || v === undefined ? '' : String(v))

function numberCondition(column: string, c: ParsedNumberFilter): Cond {
  switch (c.mode) {
    case 'blank':
      return { sql: `${column} IS NULL`, test: (r) => isBlank(cell(r, column)) }
    case 'notBlank':
      return { sql: `${column} IS NOT NULL`, test: (r) => !isBlank(cell(r, column)) }
    case 'range':
      return {
        sql: `${column} BETWEEN ${c.min} AND ${c.max}`,
        test: (r) => {
          const v = cell(r, column)
          if (isBlank(v)) return false
          const n = Number(v)
          return n >= c.min && n <= c.max
        },
      }
    case 'comparison': {
      const op = c.operator === '!=' ? '<>' : c.operator
      return {
        sql: `${column} ${op} ${c.value}`,
        test: (r) => {
          const v = cell(r, column)
          if (isBlank(v)) return false
          const n = Number(v)
          switch (c.operator) {
            case '>': return n > c.value
            case '>=': return n >= c.value
            case '<': return n < c.value
            case '<=': return n <= c.value
            case '=': return n === c.value
            case '!=': return n !== c.value
          }
        },
      }
    }
  }
}

function textCondition(column: string, c: ParsedTextFilter): Cond {
  switch (c.mode) {
    case 'blank':
      return { sql: `(${column} IS NULL OR ${column} = '')`, test: (r) => isBlank(cell(r, column)) }
    case 'notBlank':
      return { sql: `(${column} IS NOT NULL AND ${column} <> '')`, test: (r) => !isBlank(cell(r, column)) }
    default: {
      const v = c.value.toLowerCase()
      const e = likeEscape(v).replace(/'/g, "''")
      const lower = `LOWER(${column})`
      const sql =
        c.mode === 'equals' ? `${lower} = ${q(v)}`
        : c.mode === 'startsWith' ? `${lower} LIKE '${e}%'`
        : c.mode === 'endsWith' ? `${lower} LIKE '%${e}'`
        : `${lower} LIKE '%${e}%'`
      return {
        sql,
        test: (r) => {
          const s = str(cell(r, column)).toLowerCase()
          switch (c.mode) {
            case 'equals': return s === v
            case 'startsWith': return s.startsWith(v)
            case 'endsWith': return s.endsWith(v)
            default: return s.includes(v)
          }
        },
      }
    }
  }
}

const pad = (n: number) => String(n).padStart(2, '0')
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

function resolvePreset(preset: string): { from: string; to: string } | null {
  const now = new Date()
  if (preset === 'today') return { from: ymd(now), to: ymd(now) }
  if (preset === 'thisMonth') {
    return { from: ymd(new Date(now.getFullYear(), now.getMonth(), 1)), to: ymd(new Date(now.getFullYear(), now.getMonth() + 1, 0)) }
  }
  if (preset === 'last30days') {
    const from = new Date(now)
    from.setDate(from.getDate() - 29)
    return { from: ymd(from), to: ymd(now) }
  }
  return null
}

function dateCondition(column: string, c: ParsedDateFilter): Cond {
  const val = (r: Customer) => str(cell(r, column))
  switch (c.mode) {
    case 'blank':
      return { sql: `${column} IS NULL`, test: (r) => isBlank(cell(r, column)) }
    case 'notBlank':
      return { sql: `${column} IS NOT NULL`, test: (r) => !isBlank(cell(r, column)) }
    case 'range':
      return { sql: `${column} BETWEEN ${q(c.from)} AND ${q(c.to)}`, test: (r) => !isBlank(cell(r, column)) && val(r) >= c.from && val(r) <= c.to }
    case 'onOrAfter':
      return { sql: `${column} >= ${q(c.value)}`, test: (r) => !isBlank(cell(r, column)) && val(r) >= c.value }
    case 'onOrBefore':
      return { sql: `${column} <= ${q(c.value)}`, test: (r) => !isBlank(cell(r, column)) && val(r) <= c.value }
    case 'equals':
      return { sql: `${column} = ${q(c.value)}`, test: (r) => !isBlank(cell(r, column)) && val(r) === c.value }
    case 'notEquals':
      return { sql: `${column} <> ${q(c.value)}`, test: (r) => !isBlank(cell(r, column)) && val(r) !== c.value }
    case 'preset': {
      const range = resolvePreset(c.preset)
      if (!range) return { sql: 'TRUE /* 不明なプリセット */', test: () => true }
      return {
        sql: `${column} BETWEEN ${q(range.from)} AND ${q(range.to)} /* ${c.preset} */`,
        test: (r) => !isBlank(cell(r, column)) && val(r) >= range.from && val(r) <= range.to,
      }
    }
  }
}

function setCondition(column: string, set: { mode?: 'include' | 'exclude' | undefined; values: string[] }): Cond {
  const exclude = set.mode === 'exclude'
  const withBlank = set.values.includes('')
  const listed = set.values.filter((v) => v !== '')
  const inList = listed.length > 0 ? `${column} ${exclude ? 'NOT IN' : 'IN'} (${listed.map(q).join(', ')})` : null
  let sql: string
  if (!exclude) {
    const parts = [inList, withBlank ? `${column} IS NULL OR ${column} = ''` : null].filter(Boolean)
    sql = parts.length === 0 ? 'FALSE' : `(${parts.join(' OR ')})`
  } else {
    const parts = [inList ?? 'TRUE', withBlank ? `${column} IS NOT NULL AND ${column} <> ''` : null].filter(Boolean)
    // NOT IN は NULL を落とすので、空白を除いていないときは空白を足す
    sql = withBlank ? `(${parts.join(' AND ')})` : `(${parts.join(' AND ')} OR ${column} IS NULL OR ${column} = '')`
  }
  const values = new Set(set.values)
  return {
    sql,
    test: (r) => {
      const hit = values.has(str(cell(r, column)))
      return exclude ? !hit : hit
    },
  }
}

const AND = (conds: (Cond | null)[]): Cond | null => {
  const list = conds.filter((c): c is Cond => c !== null)
  if (list.length === 0) return null
  if (list.length === 1) return list[0]
  return { sql: list.map((c) => c.sql).join(' AND '), test: (r) => list.every((c) => c.test(r)) }
}
const JOIN = (first: Cond, join: 'and' | 'or', second: Cond): Cond => ({
  sql: `(${first.sql} ${join === 'or' ? 'OR' : 'AND'} ${second.sql})`,
  test: join === 'or' ? (r) => first.test(r) || second.test(r) : (r) => first.test(r) && second.test(r),
})

// ガイドの toWhere と同じ組み立て: (1 つ目 join 2 つ目) AND set。1 つ目が無ければ 2 つ目は読まない
function filterToCond(column: string, filter: ColumnFilterValue): Cond | null {
  switch (filter.kind) {
    case 'number': {
      if (!filter.parsed) return filter.raw ? textCondition(column, { mode: 'contains', value: filter.raw }) : null
      const first = numberCondition(column, filter.parsed)
      return filter.second ? JOIN(first, filter.second.join, numberCondition(column, filter.second.condition)) : first
    }
    case 'numberSet': {
      const first = filter.condition ? numberCondition(column, filter.condition) : null
      const second = first && filter.second ? numberCondition(column, filter.second.condition) : null
      return AND([first && second ? JOIN(first, filter.second!.join, second) : first, filter.set ? setCondition(column, filter.set) : null])
    }
    case 'text':
    case 'date': {
      const mode = filter.mode ?? 'contains'
      const firstParsed: ParsedTextFilter | null =
        mode === 'blank' || mode === 'notBlank' ? { mode } : filter.value.trim() === '' ? null : { mode, value: filter.value.trim() }
      if (!firstParsed) return null
      const first = textCondition(column, firstParsed)
      return filter.second ? JOIN(first, filter.second.join, textCondition(column, filter.second.condition)) : first
    }
    case 'textSet': {
      const first = filter.condition ? textCondition(column, filter.condition) : null
      const second = first && filter.second ? textCondition(column, filter.second.condition) : null
      return AND([first && second ? JOIN(first, filter.second!.join, second) : first, filter.set ? setCondition(column, filter.set) : null])
    }
    case 'dateSet': {
      const first = filter.condition ? dateCondition(column, filter.condition) : null
      const second = first && filter.second ? dateCondition(column, filter.second.condition) : null
      return AND([first && second ? JOIN(first, filter.second!.join, second) : first, filter.set ? setCondition(column, filter.set) : null])
    }
    case 'set':
      return setCondition(column, filter)
    case 'select':
      return { sql: `${column} = ${q(filter.value)}`, test: (r) => str(cell(r, column)) === filter.value }
    case 'custom': {
      // 担当者の列: 打った文字を名前の空白を無視して含む
      const v = String(filter.value ?? '').replace(/\s+/g, '')
      if (!v) return null
      return {
        sql: `REPLACE(${column}, ' ', '') LIKE '%${likeEscape(v).replace(/'/g, "''")}%' /* custom */`,
        test: (r) => str(cell(r, column)).replace(/\s+/g, '').includes(v),
      }
    }
  }
}

const SEARCH_COLUMNS = ['code', 'name', 'kana', 'prefecture', 'city', 'email', 'owner', 'memo'] as const

export function buildWhere(query: ServerSideQuery): Cond | null {
  const conds: (Cond | null)[] = []
  const g = query.globalText?.trim().toLowerCase()
  if (g) {
    const e = likeEscape(g).replace(/'/g, "''")
    conds.push({
      sql: `(${SEARCH_COLUMNS.map((c) => `LOWER(${c}) LIKE '%${e}%'`).join(' OR ')})`,
      test: (r) => SEARCH_COLUMNS.some((c) => str(r[c]).toLowerCase().includes(g)),
    })
  }
  for (const [key, filter] of Object.entries(query.columnFilters ?? {})) conds.push(filterToCond(key, filter))
  return AND(conds)
}

export function buildSql(query: ServerSideQuery): string {
  const where = buildWhere(query)
  const order = (query.sort ?? []).map((s) => `${s.columnKey} ${s.direction.toUpperCase()}`).join(', ')
  return `SELECT * FROM customers${where ? `\nWHERE ${where.sql}` : ''}${order ? `\nORDER BY ${order}` : ''}`
}

const collator = new Intl.Collator('ja')
function applyQuery(query: ServerSideQuery): Customer[] {
  const where = buildWhere(query)
  let result = where ? customers.filter(where.test) : customers
  const sort = query.sort ?? []
  if (sort.length > 0) {
    result = [...result].sort((a, b) => {
      for (const { columnKey, direction } of sort) {
        const av = a[columnKey as keyof Customer]
        const bv = b[columnKey as keyof Customer]
        let diff: number
        if (isBlank(av) || isBlank(bv)) diff = isBlank(av) === isBlank(bv) ? 0 : isBlank(av) ? 1 : -1
        else diff = typeof av === 'number' && typeof bv === 'number' ? av - bv : collator.compare(String(av), String(bv))
        if (diff !== 0) return direction === 'desc' && !(isBlank(av) || isBlank(bv)) ? -diff : diff
      }
      return a.id - b.id
    })
  }
  return result
}

// ---- 問い合わせの記録(画面と点検のスクリプトが読む) ----
export type RequestLog = {
  seq: number
  at: number
  startIndex: number
  endIndex: number
  queryKey: string
  query: ServerSideQuery
  sql: string
  status: 'pending' | 'ok' | 'error' | 'aborted'
  total?: number
}
export const requestLog: RequestLog[] = []
const listeners = new Set<() => void>()
export const subscribeLog = (fn: () => void) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
const emit = () => listeners.forEach((fn) => fn())

export const settings = {
  failRate: 0.1,
  minDelay: 300,
  maxDelay: 800,
  saveFailRate: 0.1,
}

const delay = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms)
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer)
        reject(signal.reason ?? new DOMException('aborted', 'AbortError'))
      },
      { once: true },
    )
  })

let lastQueryKey: string | null = null
let lastResult: Customer[] = []
let seq = 0

export async function fetchCustomers(params: {
  startIndex: number
  endIndex: number
  query: ServerSideQuery
  signal: AbortSignal
}): Promise<{ rows: Customer[]; totalRowCount: number }> {
  const queryKey = JSON.stringify(params.query)
  const entry: RequestLog = {
    seq: ++seq,
    at: performance.now(),
    startIndex: params.startIndex,
    endIndex: params.endIndex,
    queryKey,
    query: JSON.parse(queryKey),
    sql: buildSql(params.query),
    status: 'pending',
  }
  requestLog.push(entry)
  emit()
  try {
    await delay(settings.minDelay + Math.random() * (settings.maxDelay - settings.minDelay), params.signal)
  } catch (e) {
    entry.status = 'aborted'
    emit()
    throw e
  }
  if (Math.random() < settings.failRate) {
    entry.status = 'error'
    emit()
    throw new Error('サーバーが混み合っています(擬似)')
  }
  if (queryKey !== lastQueryKey) {
    lastResult = applyQuery(params.query)
    lastQueryKey = queryKey
  }
  entry.status = 'ok'
  entry.total = lastResult.length
  emit()
  return { rows: lastResult.slice(params.startIndex, params.endIndex).map((c) => ({ ...c })), totalRowCount: lastResult.length }
}

export async function saveCustomers(rows: Customer[]): Promise<void> {
  await delay(400)
  if (Math.random() < settings.saveFailRate) throw new Error('保存に失敗しました(擬似)')
  for (const row of rows) customers[row.id - 1] = { ...row }
  lastQueryKey = null
}

// 市区町村の候補(ほかの列の条件で絞った DISTINCT)
export async function distinctCities(columnFilters: Record<string, ColumnFilterValue>, signal: AbortSignal): Promise<GetFilterOptionsResult> {
  await delay(250, signal)
  const where = buildWhere({ columnFilters })
  const set = new Set<string>()
  for (const c of customers) if (!where || where.test(c)) set.add(c.city)
  const options = ALL_CITIES.filter((c) => set.has(c)).map((c) => ({ value: c, label: c }))
  return { options }
}

// 点検用: 同じ条件をクライアント側で数える
export function countFor(query: ServerSideQuery): number {
  return applyQuery(query).length
}

// 点検用: 生のデータ(画面からは使わない)
export const rawCustomers = customers
