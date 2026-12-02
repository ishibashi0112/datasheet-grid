import { numberFormatter, type GridColumn, type GridRowKey } from '@ishibashi0112/spreadsheet-grid-solid'
import { SUPPLIERS, type BomRow } from './data'

const yen = numberFormatter({ maximumFractionDigits: 0 })
const qtyFormat = numberFormatter({ maximumFractionDigits: 2 })

// 行のキーと親のキー(ツリーデータは rowKeyGetter の値で親を探す)
export const rowKey = (row: BomRow): GridRowKey => row.id
export const getParentKey = (row: BomRow) => row.parentId

export const amountOf = (row: BomRow): number | null =>
  row.unitPrice == null || row.qty == null ? null : Math.round(row.qty * row.unitPrice)

export const columns: GridColumn<BomRow>[] = [
  { key: 'code', title: '品番', width: 120, pinned: 'left', filterType: 'text' },
  {
    key: 'name',
    title: '品名',
    width: 260,
    minWidth: 160,
    editable: true,
    filterType: 'text',
    // 木の列。字下げと印はグリッドが描き、ここは右の中身だけ(子を持つ行は太字)
    renderCell: (ctx) => (
      <span
        class="bom-name"
        style={{ 'font-weight': ctx.tree?.hasChildren ? 600 : 400 }}
        data-kind={ctx.row.kind}
      >
        {String(ctx.value ?? '')}
      </span>
    ),
  },
  {
    key: 'kind',
    title: '区分',
    width: 90,
    editable: false,
    filterType: 'set',
  },
  {
    key: 'qty',
    title: '数量',
    width: 90,
    align: 'right',
    editor: { type: 'number', min: 0 },
    valueFormatter: qtyFormat,
    filterType: 'number',
  },
  { key: 'unit', title: '単位', width: 60, editable: false },
  {
    key: 'unitPrice',
    title: '単価',
    width: 110,
    align: 'right',
    editor: { type: 'number', min: 0 },
    valueFormatter: yen,
    filterType: 'number',
  },
  {
    key: 'amount',
    title: '金額',
    width: 140,
    align: 'right',
    editable: false,
    getValue: amountOf,
    valueFormatter: yen,
    aggFunc: 'sum', // 子を持つ行は下にある部品・材料の金額の合計
    filterType: 'number',
  },
  {
    key: 'supplier',
    title: '仕入先',
    width: 140,
    editor: { type: 'select', options: SUPPLIERS.map((value) => ({ value, label: value })) },
    filterType: 'set',
  },
]
