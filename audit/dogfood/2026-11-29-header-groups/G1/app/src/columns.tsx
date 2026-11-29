import { numberFormatter, type GridColumn, type GridColumnGroup } from '@ishibashi0112/spreadsheet-grid'
import { CATEGORIES, MONTHS, QUARTERS, WAREHOUSES, monthKey, type Item, type WarehouseKey } from './data'

const fmt = numberFormatter()
const fmt1 = numberFormatter({ maximumFractionDigits: 1 })

const num = (v: unknown) => (typeof v === 'number' ? v : 0)

const warehouseTotal = (row: Item, w: WarehouseKey) => MONTHS.reduce((sum, m) => sum + num(row[monthKey(w, m)]), 0)

const monthColumn = (w: WarehouseKey, m: number): GridColumn<Item> => ({
  key: monthKey(w, m),
  title: `${m}月`,
  width: 72,
  align: 'right',
  editable: true,
  editor: { type: 'number', min: 0, integer: true },
  valueFormatter: fmt,
  filterType: 'number',
  aggFunc: 'sum',
  // 在庫の少ない月ほど赤く
  conditionalFormat: { colorScale: { min: 0, max: 120, colors: ['#fca5a5', 'var(--ssg-cell-bg)'] } },
})

export const defaultColumns: GridColumn<Item>[] = [
  { key: 'code', title: '品番', width: 100, pinned: 'left', editable: false, filterType: 'text' },
  { key: 'name', title: '品名', width: 160, pinned: 'left', editable: true, filterType: 'text' },
  {
    key: 'category',
    title: '分類',
    width: 80,
    editable: true,
    editor: { type: 'select', options: CATEGORIES.map((c) => ({ value: c, label: c })) },
    filterType: 'set',
  },
  {
    key: 'safety',
    title: '安全在庫',
    width: 80,
    align: 'right',
    editor: { type: 'number', min: 0, integer: true },
    filterType: 'number',
  },
  ...WAREHOUSES.flatMap((w) => [
    ...MONTHS.map((m) => monthColumn(w.key, m)),
    {
      key: `${w.key}_total`,
      title: '年計',
      width: 80,
      align: 'right',
      editable: false,
      getValue: (row: Item) => warehouseTotal(row, w.key),
      valueFormatter: fmt,
      aggFunc: 'sum',
      filterType: 'number',
      conditionalFormat: { dataBar: {} },
    } satisfies GridColumn<Item>,
  ]),
  {
    key: 'allTotal',
    title: '全倉庫合計',
    width: 100,
    align: 'right',
    pinned: 'right',
    editable: false,
    getValue: (row) => WAREHOUSES.reduce((s, w) => s + warehouseTotal(row, w.key), 0),
    valueFormatter: fmt,
    aggFunc: 'sum',
    filterType: 'number',
  },
  {
    key: 'allAvg',
    title: '月平均',
    width: 80,
    align: 'right',
    pinned: 'right',
    editable: false,
    getValue: (row) => Math.round(WAREHOUSES.reduce((s, w) => s + warehouseTotal(row, w.key), 0) / 12),
    valueFormatter: fmt1,
    aggFunc: 'avg',
  },
]

// 倉庫 → 四半期 → 月 の 3 段 + 倉庫ごとの年計
export const buildColumnGroups = (withQuarters = true): GridColumnGroup[] => [
  { key: 'product', title: '商品', children: ['code', 'name'] },
  ...WAREHOUSES.map(
    (w, wi): GridColumnGroup => ({
      key: w.key,
      title: w.title,
      // 東京と福岡は中央寄せ、大阪と札幌は左のまま(留まる)
      headerAlign: wi % 2 === 0 ? 'center' : 'left',
      className: `wh-group wh-${w.key}`,
      collapsible: { keep: [`${w.key}_total`] },
      children: !withQuarters ? [...MONTHS.map((m) => monthKey(w.key, m)), `${w.key}_total`] : [
        ...QUARTERS.map(
          (q): GridColumnGroup => ({
            key: `${w.key}_${q.key}`,
            title: `${q.title}(${q.months[0]}〜${q.months[2]}月)`,
            collapsible: true,
            // 大阪の四半期だけ右寄せ
            ...(w.key === 'osaka' ? { headerAlign: 'right' as const } : {}),
            children: q.months.map((m) => monthKey(w.key, m)),
          }),
        ),
        `${w.key}_total`,
      ],
    }),
  ),
  { key: 'summary', title: '全倉庫', headerAlign: 'center', children: ['allTotal', 'allAvg'] },
]

export const columnGroups = buildColumnGroups(true)
export const columnGroupsNoQuarters = buildColumnGroups(false)