// 1.10.0 までのやり方の列定義
//   日付 = ブラウザの date エディタ / 時刻 = text + validate(HH:mm) / タグ = 「,」でつないだ文字 /
//   行ごとに違う入力 = custom エディタ + canEditCell
import { useEffect, useRef, useState } from 'react'
import { numberFormatter, type CellEditorContext, type GridColumn } from '@ishibashi0112/spreadsheet-grid'
import { ASSIGNEES, CATEGORIES, LEVELS, SITES, type WorkOrder } from './data'

const toOptions = (values: readonly string[]) => values.map((value) => ({ value, label: value }))
export const SITE_OPTIONS = toOptions(SITES)
export const CATEGORY_OPTIONS = toOptions(CATEGORIES)
export const ASSIGNEE_OPTIONS = toOptions(ASSIGNEES)
export const LEVEL_OPTIONS = toOptions(LEVELS)

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/

export const validateTime = ({ value }: { value: unknown }) =>
  value === null || value === undefined || value === '' || (typeof value === 'string' && TIME_RE.test(value)) || '時刻は HH:mm で入力してください'

// 記録値の custom エディタ(行の種類で入力欄を変える)
function RecordEditor({ ctx }: { ctx: CellEditorContext<WorkOrder> }) {
  const kind = ctx.row.recordKind
  const ref = useRef<HTMLInputElement & HTMLSelectElement>(null)
  const [draft, setDraft] = useState(() => {
    if (ctx.initialText !== String(ctx.value ?? '')) return ctx.initialText
    return ctx.value === null || ctx.value === undefined ? '' : String(ctx.value)
  })
  useEffect(() => {
    ref.current?.focus()
    if (ref.current && 'select' in ref.current && kind !== 'level' && kind !== 'check') ref.current.select()
  }, [kind])
  const style = { width: '100%', height: '100%', boxSizing: 'border-box' as const, background: 'var(--ssg-cell-bg)', border: 0, font: 'inherit' }
  const toValue = (text: string) => {
    if (kind === 'measure') {
      if (text.trim() === '') return null
      const n = Number(text)
      return Number.isFinite(n) ? n : text
    }
    if (kind === 'check') return text === 'true'
    return text
  }
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      ctx.commit(toValue(draft), 'down')
    } else if (event.key === 'Tab') {
      event.preventDefault()
      ctx.commit(toValue(draft), event.shiftKey ? 'left' : 'right')
    } else if (event.key === 'Escape') {
      event.preventDefault()
      ctx.cancel()
    }
  }
  if (kind === 'level' || kind === 'check') {
    return (
      <select
        ref={ref}
        aria-label="記録値"
        style={style}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={onKeyDown}
        onBlur={() => ctx.commit(toValue(draft))}
      >
        {kind === 'level'
          ? LEVEL_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))
          : [
              <option key="true" value="true">
                済
              </option>,
              <option key="false" value="false">
                未
              </option>,
            ]}
      </select>
    )
  }
  return (
    <input
      ref={ref}
      aria-label="記録値"
      style={style}
      inputMode={kind === 'measure' ? 'decimal' : undefined}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onKeyDown={onKeyDown}
      onBlur={() => ctx.commit(toValue(draft))}
    />
  )
}

export const formatRecord = (row: WorkOrder | undefined, value: unknown) => {
  if (!row) return value === null || value === undefined ? '' : String(value)
  if (row.recordKind === 'check') return value === true ? '済' : value === false ? '未' : ''
  if (row.recordKind === 'measure' && typeof value === 'number') return `${value.toFixed(1)} ℃`
  if (row.recordKind === 'none') return '—'
  return value === null || value === undefined ? '' : String(value)
}

export const yen = numberFormatter({ maximumFractionDigits: 0 })

export function createOrderColumnsV1(): GridColumn<WorkOrder>[] {
  return [
    { key: 'code', title: '作業番号', width: 110, pinned: 'left', editable: false, filterType: 'text' },
    { key: 'title', title: '作業名', width: 190, editable: true, filterType: 'text' },
    { key: 'site', title: '拠点', width: 110, editable: true, editor: { type: 'select', options: SITE_OPTIONS }, filterType: 'set' },
    { key: 'assignee', title: '担当', width: 120, editable: true, editor: { type: 'select', options: ASSIGNEE_OPTIONS }, filterType: 'set' },
    { key: 'category', title: '区分', width: 80, editable: true, editor: { type: 'select', options: CATEGORY_OPTIONS }, filterType: 'set' },
    { key: 'workDate', title: '作業日', width: 130, editable: true, editor: { type: 'date' }, filterType: 'dateSet' },
    { key: 'startTime', title: '開始', width: 80, editable: true, validate: validateTime, filterType: 'text' },
    { key: 'tags', title: 'タグ', width: 160, editable: true, filterType: 'text' },
    {
      key: 'record',
      title: '記録値',
      width: 110,
      editable: true,
      editor: { type: 'custom', render: (ctx) => <RecordEditor ctx={ctx} /> },
      valueFormatter: ({ value, row }) => formatRecord(row, value),
    },
    { key: 'hours', title: '工数', width: 80, align: 'right', editable: true, editor: { type: 'number', min: 0, integer: true }, aggFunc: 'sum' },
    { key: 'cost', title: '費用', width: 110, align: 'right', editable: true, editor: { type: 'number', min: 0 }, valueFormatter: yen, aggFunc: 'sum' },
  ]
}

// 記録値の行で、種類が none の行は書けない
export const canEditOrderCell = (_rowIndex: number, _colIndex: number, row: WorkOrder, column: GridColumn<WorkOrder>) =>
  !(column.key === 'record' && row.recordKind === 'none')
