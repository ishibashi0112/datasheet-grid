// ドキュメント(1.17 の wire format)どおりの判定を自分で書いて、期待の行の数を出す
import { createItems, type Item } from '../../app-cand/src/data'
import { ownerMatches } from '../../app-cand/src/columns'

const isBlank = (v: unknown) => v === null || v === undefined || v === ''
type Any = any

function num(value: unknown, p: Any): boolean {
  if (p.mode === 'blank') return isBlank(value)
  if (p.mode === 'notBlank') return !isBlank(value)
  if (isBlank(value)) return false
  const n = Number(value)
  if (p.mode === 'range') return n >= p.min && n <= p.max
  switch (p.operator) {
    case '>': return n > p.value
    case '>=': return n >= p.value
    case '<': return n < p.value
    case '<=': return n <= p.value
    case '=': return n === p.value
    case '!=': return n !== p.value
  }
  throw new Error('op ' + p.operator)
}
function text(value: unknown, c: Any): boolean {
  const s = String(value ?? '').toLowerCase()
  const mode = c.mode ?? 'contains'
  if (mode === 'blank') return isBlank(value)
  if (mode === 'notBlank') return !isBlank(value)
  const q = String(c.value ?? '').trim().toLowerCase()
  if (mode === 'contains') return s.includes(q)
  if (mode === 'equals') return s === q
  if (mode === 'startsWith') return s.startsWith(q)
  if (mode === 'endsWith') return s.endsWith(q)
  throw new Error('mode ' + mode)
}
function date(value: unknown, c: Any): boolean {
  const v = isBlank(value) ? '' : String(value)
  switch (c.mode) {
    case 'blank': return v === ''
    case 'notBlank': return v !== ''
    case 'range': return v !== '' && v >= c.from && v <= c.to
    case 'onOrAfter': return v !== '' && v >= c.value
    case 'onOrBefore': return v !== '' && v <= c.value
    case 'equals': return v === c.value
    case 'notEquals': return v !== c.value
  }
  throw new Error('date mode ' + c.mode)
}
function set(value: unknown, s: Any) {
  if (!s) return true
  const hit = s.values.includes(isBlank(value) ? '' : String(value))
  return s.mode === 'exclude' ? !hit : hit
}
function joined(first: boolean, second: Any, fn: (c: Any) => boolean) {
  if (!second) return first
  const b = fn(second.condition)
  return second.join === 'or' ? first || b : first && b
}
export function match(value: unknown, f: Any, row: Item): boolean {
  switch (f.kind) {
    case 'text':
    case 'date':
      return joined(text(value, { mode: f.mode, value: f.value }), f.second, (c) => text(value, c))
    case 'select': return String(value ?? '') === f.value
    case 'set': return set(value, f)
    case 'number':
      if (!f.parsed) return true
      return joined(num(value, f.parsed), f.second, (c) => num(value, c))
    case 'numberSet':
      return (f.condition ? joined(num(value, f.condition), f.second, (c) => num(value, c)) : true) && set(value, f.set)
    case 'textSet':
      return (f.condition ? joined(text(value, f.condition), f.second, (c) => text(value, c)) : true) && set(value, f.set)
    case 'dateSet':
      return (f.condition ? joined(date(value, f.condition), f.second, (c) => date(value, c)) : true) && set(isBlank(value) ? '' : String(value), f.set)
    case 'custom':
      return typeof f.value === 'string' ? ownerMatches(row.owner, f.value) : true
  }
  throw new Error('kind ' + f.kind)
}
export function expectedCount(count: number, seed: number | undefined, filters: Any, edits?: (rows: Item[]) => void): number {
  const rows = createItems(count, seed)
  edits?.(rows)
  const g = String(filters.globalText ?? '').trim().toLowerCase()
  return rows.filter((row) => {
    for (const [k, f] of Object.entries(filters.columnFilters ?? {})) if (!match((row as Any)[k], f, row)) return false
    return true
  }).length
}
