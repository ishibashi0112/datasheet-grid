// 1.16 の API リファレンスの wire format を読んで書いた、サーバーの WHERE の組み立て(網羅の検査つき)
import type { ColumnFilterValue, ServerSideQuery } from '@ishibashi0112/spreadsheet-grid'

const assertNever = (x: never): never => {
  throw new Error('知らない形: ' + JSON.stringify(x))
}
const q = (s: string) => `'${s.replace(/'/g, "''")}'`

type NumberParsed = Extract<ColumnFilterValue, { kind: 'number' }>['parsed']
type TextSetCondition = NonNullable<Extract<ColumnFilterValue, { kind: 'textSet' }>['condition']>
type DateSetCondition = NonNullable<Extract<ColumnFilterValue, { kind: 'dateSet' }>['condition']>

function numberWhere(col: string, p: NonNullable<NumberParsed>): string {
  switch (p.mode) {
    case 'comparison':
      return `${col} ${p.operator === '!=' ? '<>' : p.operator} ${p.value}`
    case 'range':
      return `${col} BETWEEN ${p.min} AND ${p.max}`
    case 'blank':
      return `${col} IS NULL`
    case 'notBlank':
      return `${col} IS NOT NULL`
    default:
      return assertNever(p)
  }
}
function textWhere(col: string, c: TextSetCondition): string {
  switch (c.mode) {
    case 'contains':
      return `${col} LIKE ${q('%' + c.value + '%')}`
    case 'equals':
      return `${col} = ${q(c.value)}`
    case 'startsWith':
      return `${col} LIKE ${q(c.value + '%')}`
    case 'endsWith':
      return `${col} LIKE ${q('%' + c.value)}`
    case 'blank':
      return `(${col} IS NULL OR ${col} = '')`
    case 'notBlank':
      return `(${col} IS NOT NULL AND ${col} <> '')`
    default:
      return assertNever(c)
  }
}
function dateWhere(col: string, c: DateSetCondition): string {
  switch (c.mode) {
    case 'equals':
      return `${col} = ${q(c.value)}`
    case 'notEquals':
      return `${col} <> ${q(c.value)}`
    case 'onOrAfter':
      return `${col} >= ${q(c.value)}`
    case 'onOrBefore':
      return `${col} <= ${q(c.value)}`
    case 'range':
      return `${col} BETWEEN ${q(c.from)} AND ${q(c.to)}`
    case 'blank':
      return `${col} IS NULL`
    case 'notBlank':
      return `${col} IS NOT NULL`
    case 'preset':
      return `/* preset ${c.preset} */ TRUE`
    default:
      return assertNever(c)
  }
}
function setWhere(col: string, s: { mode?: 'include' | 'exclude'; values: string[] }) {
  return `${col} ${s.mode === 'exclude' ? 'NOT IN' : 'IN'} (${s.values.map(q).join(', ')})`
}

export function filterWhere(col: string, f: ColumnFilterValue): string {
  switch (f.kind) {
    case 'text':
    case 'date':
      return `${col} LIKE ${q('%' + f.value + '%')}`
    case 'select':
      return `${col} = ${q(f.value)}`
    case 'set':
      return setWhere(col, f)
    case 'number':
      return f.parsed ? numberWhere(col, f.parsed) : 'TRUE'
    case 'numberSet':
      return [f.condition ? numberWhere(col, f.condition) : null, f.set ? setWhere(col, f.set) : null].filter(Boolean).join(' AND ') || 'TRUE'
    case 'textSet':
      return [f.condition ? textWhere(col, f.condition) : null, f.set ? setWhere(col, f.set) : null].filter(Boolean).join(' AND ') || 'TRUE'
    case 'dateSet':
      return [f.condition ? dateWhere(col, f.condition) : null, f.set ? setWhere(col, f.set) : null].filter(Boolean).join(' AND ') || 'TRUE'
    case 'custom':
      return `/* custom ${JSON.stringify(f.value)} */ TRUE`
    default:
      return assertNever(f)
  }
}

export const toWhere = (query: ServerSideQuery) =>
  Object.entries(query.columnFilters ?? {})
    .map(([k, f]) => filterWhere(k, f))
    .join(' AND ') || 'TRUE'
