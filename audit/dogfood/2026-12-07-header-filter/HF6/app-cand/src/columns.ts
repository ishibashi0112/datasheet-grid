import { numberFormatter, type GridColumn, type GridColumnGroup } from '@ishibashi0112/spreadsheet-grid'
import { CATEGORIES, WAREHOUSES, OWNERS, type Item } from './data'

const toOptions = (values: readonly string[]) => values.map((value) => ({ value, label: value }))

// 担当の列は「ひらがなでも漢字でも姓で探せる」独自の判定(filterType: 'custom')
const READINGS: Record<string, string> = { 山田: 'やまだ', 鈴木: 'すずき', 佐藤: 'さとう', 田中: 'たなか', 高橋: 'たかはし', 伊藤: 'いとう' }
export const ownerMatches = (owner: string, text: string) => {
  const q = text.trim()
  if (!q) return true
  if (owner.includes(q)) return true
  const family = owner.split(' ')[0] ?? ''
  return (READINGS[family] ?? '').startsWith(q)
}

export const createColumns = (): GridColumn<Item>[] => [
  { key: 'code', title: '品番', width: 100, pinned: 'left', filterType: 'text', editable: false },
  { key: 'name', title: '品名', width: 160, filterType: 'textSet' },
  {
    key: 'category',
    title: '区分',
    width: 100,
    filterType: 'set',
    editor: { type: 'select', options: toOptions(CATEGORIES) },
  },
  {
    key: 'warehouse',
    title: '倉庫',
    width: 90,
    filterType: 'select',
    filterOptions: toOptions(WAREHOUSES),
    editor: { type: 'select', options: toOptions(WAREHOUSES) },
  },
  {
    key: 'price',
    title: '単価',
    width: 100,
    align: 'right',
    filterType: 'number',
    editor: { type: 'number', min: 0 },
    valueFormatter: numberFormatter(),
  },
  { key: 'stock', title: '在庫', width: 90, align: 'right', filterType: 'numberSet', editor: { type: 'number', min: 0, integer: true } },
  { key: 'arrival', title: '入荷日', width: 120, filterType: 'dateSet', editor: { type: 'date' } },
  { key: 'updated', title: '更新日時', width: 140, filterType: 'date', editable: false },
  {
    key: 'owner',
    title: '担当',
    width: 110,
    filterType: 'custom',
    filterFn: (row, filter) => {
      const f = filter as { kind?: string; value?: unknown }
      return f.kind === 'custom' && typeof f.value === 'string' ? ownerMatches(row.owner, f.value) : true
    },
    editor: { type: 'select', options: toOptions(OWNERS) },
  },
  { key: 'rank', title: 'ランク', width: 80, align: 'right', filterType: 'auto', editor: { type: 'number' } },
  { key: 'memo', title: 'メモ', width: 140 },
]

export const columnGroups: GridColumnGroup[] = [
  { key: 'basic', title: '基本', children: ['name', 'category', 'warehouse'] },
  { key: 'qty', title: '数量と価格', children: ['price', 'stock'] },
  { key: 'dates', title: '日付', children: ['arrival', 'updated'] },
]
