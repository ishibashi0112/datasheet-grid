import type { GridColumn, GridColumnGroup, GridSelectEditorOption } from '@ishibashi0112/spreadsheet-grid'
import { LOCATIONS, isInspection, type Inspection, type Row } from './data'
import { FindingEditor } from './FindingEditor'

const resultOptions: GridSelectEditorOption[] = [
  { value: 'ok', label: '良' },
  { value: 'warn', label: '要注意' },
  { value: 'ng', label: '不良' },
]
const statusOptions: GridSelectEditorOption[] = ['未対応', '対応中', '完了'].map((v) => ({ value: v, label: v }))
const inspectorOptions: GridSelectEditorOption[] = ['佐藤 健太', '鈴木 美咲', '高橋 翔', '田中 陽子', '伊藤 大輔', '渡辺 さくら', '山本 拓也', '中村 結衣'].map((v) => ({ value: v, label: v }))

const resultLabel = (v: unknown) => resultOptions.find((o) => o.value === v)?.label ?? String(v ?? '')

export const columns: GridColumn<Row>[] = [
  { key: 'id', title: '点検ID', width: 96, pinned: 'left', editable: false },
  {
    key: 'equipment',
    title: '設備名',
    width: 150,
    pinned: 'left',
    validate: ({ value }) => (String(value ?? '').trim() === '' ? '設備名を入力してください' : true),
    cellNote: ({ row }) => (isInspection(row) ? row.note : undefined),
  },
  { key: 'location', title: '場所', width: 110, editor: { type: 'select', options: LOCATIONS.map((v) => ({ value: v, label: v })) } },
  { key: 'date', title: '点検日', width: 110, editor: { type: 'date' } },
  { key: 'inspector', title: '点検者', width: 110, editor: { type: 'select', options: inspectorOptions } },
  {
    key: 'temperature',
    title: '温度(℃)',
    width: 90,
    align: 'right',
    editor: { type: 'number', step: 0.1 },
    validate: ({ value }) => (value == null || (typeof value === 'number' && value >= -30 && value <= 150) ? true : '温度は -30〜150 の範囲で入力してください'),
    cellClassName: ({ value }) => (typeof value === 'number' && value > 60 ? 'over-standard' : undefined),
  },
  { key: 'pressure', title: '圧力(kPa)', width: 96, align: 'right', editor: { type: 'number', min: 0 } },
  { key: 'vibration', title: '振動(mm/s)', width: 100, align: 'right', editor: { type: 'number', min: 0, step: 0.1 } },
  {
    key: 'result',
    title: '結果',
    width: 84,
    editor: { type: 'select', options: resultOptions },
    valueFormatter: ({ value }) => resultLabel(value),
    conditionalFormat: { chips: { ok: 'good', warn: 'warning', ng: 'critical' } },
  },
  { key: 'abnormal', title: '異常', width: 64, editor: { type: 'checkbox' } },
  {
    key: 'status',
    title: '対応状況',
    width: 150,
    editor: { type: 'select', options: statusOptions },
    renderCell: (ctx) => {
      const row = ctx.row
      if (!isInspection(row)) return null
      return (
        <span className="status-cell">
          <span>{String(ctx.value ?? '')}</span>
          {!ctx.pinned && ctx.value !== '完了' && (
            <button
              type="button"
              className="status-done"
              aria-label={`${row.id} を完了にする`}
              disabled={ctx.readOnly}
              onClick={(e) => {
                e.stopPropagation()
                ctx.setValue('完了')
              }}
            >
              完了
            </button>
          )}
        </span>
      )
    },
  },
  {
    key: 'finding',
    title: '所見',
    width: 240,
    editor: { type: 'custom', render: (ctx) => <FindingEditor ctx={ctx} /> },
  },
  {
    key: 'score',
    title: '判定点',
    width: 72,
    align: 'right',
    editable: false,
    getValue: (row) => (isInspection(row) ? (row.result === 'ok' ? 100 : row.result === 'warn' ? 60 : 20) : null),
  },
]

export const columnGroups: GridColumnGroup[] = [
  { key: 'basic', title: '点検の情報', children: ['location', 'date', 'inspector'] },
  { key: 'measure', title: '測定値', children: ['temperature', 'pressure', 'vibration'], collapsible: { keep: ['temperature'] } },
  { key: 'judge', title: '判定', children: ['result', 'abnormal', 'score'] },
  { key: 'action', title: '対応', children: ['status', 'finding'] },
]

export type InspectionKey = keyof Inspection
