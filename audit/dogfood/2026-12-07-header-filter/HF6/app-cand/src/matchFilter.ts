// 1.16 までのドキュメント(serverSide の wire format)を読んで書いた、記述子の判定。
// manualFiltering のシーンと擬似サーバーで使う。
import type { ColumnFilterValue, ServerSideQuery } from '@ishibashi0112/spreadsheet-grid'
import { ownerMatches } from './columns'
import type { Item } from './data'

const isBlank = (v: unknown) => v === null || v === undefined || v === ''

type Parsed =
  | { mode: 'comparison'; operator: '>' | '>=' | '<' | '<=' | '=' | '!='; value: number }
  | { mode: 'range'; min: number; max: number }
  | { mode: 'blank' }
  | { mode: 'notBlank' }

function matchNumber(value: unknown, parsed: Parsed): boolean {
  if (parsed.mode === 'blank') return isBlank(value)
  if (parsed.mode === 'notBlank') return !isBlank(value)
  if (isBlank(value)) return false
  const n = Number(value)
  if (parsed.mode === 'range') return n >= parsed.min && n <= parsed.max
  switch (parsed.operator) {
    case '>':
      return n > parsed.value
    case '>=':
      return n >= parsed.value
    case '<':
      return n < parsed.value
    case '<=':
      return n <= parsed.value
    case '=':
      return n === parsed.value
    case '!=':
      return n !== parsed.value
  }
}

function matchSet(value: unknown, set: { mode?: 'include' | 'exclude'; values: string[] } | null) {
  if (!set) return true
  const hit = set.values.includes(isBlank(value) ? '' : String(value))
  return set.mode === 'exclude' ? !hit : hit
}

export function matchFilter(value: unknown, filter: ColumnFilterValue, row: Item): boolean {
  switch (filter.kind) {
    case 'text':
    case 'date':
      return String(value ?? '').toLowerCase().includes(filter.value.trim().toLowerCase())
    case 'select':
      return String(value ?? '') === filter.value
    case 'set':
      return matchSet(value, filter)
    case 'number':
      return filter.parsed ? matchNumber(value, filter.parsed) : String(value ?? '').includes(filter.raw)
    case 'numberSet':
      return (filter.condition ? matchNumber(value, filter.condition) : true) && matchSet(value, filter.set)
    case 'textSet': {
      const c = filter.condition
      const s = String(value ?? '').toLowerCase()
      let ok = true
      if (c) {
        if (c.mode === 'blank') ok = isBlank(value)
        else if (c.mode === 'notBlank') ok = !isBlank(value)
        else {
          const q = c.value.toLowerCase()
          ok =
            c.mode === 'contains' ? s.includes(q) : c.mode === 'equals' ? s === q : c.mode === 'startsWith' ? s.startsWith(q) : s.endsWith(q)
        }
      }
      return ok && matchSet(value, filter.set)
    }
    case 'dateSet': {
      const c = filter.condition
      const v = isBlank(value) ? '' : String(value)
      let ok = true
      if (c) {
        switch (c.mode) {
          case 'blank':
            ok = v === ''
            break
          case 'notBlank':
            ok = v !== ''
            break
          case 'range':
            ok = v !== '' && v >= c.from && v <= c.to
            break
          case 'onOrAfter':
            ok = v !== '' && v >= c.value
            break
          case 'onOrBefore':
            ok = v !== '' && v <= c.value
            break
          case 'equals':
            ok = v === c.value
            break
          case 'notEquals':
            ok = v !== c.value
            break
          case 'preset':
            ok = true
            break
        }
      }
      return ok && matchSet(v, filter.set)
    }
    case 'custom':
      return typeof filter.value === 'string' ? ownerMatches(row.owner, filter.value) : true
    default:
      return true
  }
}

export function applyQuery(rows: readonly Item[], query: ServerSideQuery): Item[] {
  const filters = Object.entries(query.columnFilters ?? {})
  const g = (query.globalText ?? '').trim().toLowerCase()
  let out = rows.filter((row) => {
    for (const [key, f] of filters) {
      if (!matchFilter((row as Record<string, unknown>)[key], f, row)) return false
    }
    if (g) {
      return Object.values(row).some((v) => String(v ?? '').toLowerCase().includes(g))
    }
    return true
  })
  if (query.sort && query.sort.length) {
    const sorts = query.sort
    out = [...out].sort((a, b) => {
      for (const s of sorts) {
        const av = (a as Record<string, unknown>)[s.columnKey]
        const bv = (b as Record<string, unknown>)[s.columnKey]
        if (av === bv) continue
        if (isBlank(av)) return 1
        if (isBlank(bv)) return -1
        const c = (av as number | string) < (bv as number | string) ? -1 : 1
        return s.direction === 'desc' ? -c : c
      }
      return 0
    })
  }
  return out
}
