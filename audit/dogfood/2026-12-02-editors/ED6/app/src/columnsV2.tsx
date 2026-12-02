// 新しいエディタへ書き換えた列定義
//   日付 = カレンダー / 時刻 = type: 'time' / タグ = 複数選択(値は配列) / 行ごとの入力 = editorForRow / 完了日時 = datetime
import type { GridColumn, GridColumnEditor } from '@ishibashi0112/spreadsheet-grid'
import type { RecordKind } from './data'
import { ASSIGNEE_OPTIONS, CATEGORY_OPTIONS, LEVEL_OPTIONS, SITE_OPTIONS, yen } from './columnsV1'
import { TAG_OPTIONS, type WorkOrderV2 } from './dataV2'

export const formatRecordV2 = (row: { recordKind: RecordKind } | undefined, value: unknown) => {
  if (!row) return value === null || value === undefined ? '' : String(value)
  if (row.recordKind === 'check') return value === true ? '済' : value === false ? '未' : ''
  if (row.recordKind === 'measure' && typeof value === 'number') return `${value.toFixed(1)} ℃`
  if (row.recordKind === 'none') return '—'
  return value === null || value === undefined ? '' : String(value)
}

const RECORD_EDITORS: Record<RecordKind, GridColumnEditor<WorkOrderV2> | undefined> = {
  measure: { type: 'number', min: 0, max: 200 },
  level: { type: 'select', options: LEVEL_OPTIONS },
  check: { type: 'checkbox' },
  memo: undefined, // 列の editor(text)
  none: undefined,
}

export function createOrderColumnsV2(): GridColumn<WorkOrderV2>[] {
  return [
    { key: 'code', title: '作業番号', width: 110, pinned: 'left', editable: false, filterType: 'text' },
    { key: 'title', title: '作業名', width: 190, editable: true, filterType: 'text' },
    { key: 'site', title: '拠点', width: 110, editable: true, editor: { type: 'select', options: SITE_OPTIONS }, filterType: 'set' },
    { key: 'assignee', title: '担当', width: 120, editable: true, editor: { type: 'select', options: ASSIGNEE_OPTIONS }, filterType: 'set' },
    { key: 'category', title: '区分', width: 80, editable: true, editor: { type: 'select', options: CATEGORY_OPTIONS }, filterType: 'set' },
    { key: 'workDate', title: '作業日', width: 130, editable: true, editor: { type: 'date', picker: 'calendar' }, filterType: 'dateSet' },
    { key: 'startTime', title: '開始', width: 80, editable: true, editor: { type: 'time', step: 15, strict: true }, filterType: 'auto' },
    {
      key: 'tags',
      title: 'タグ',
      width: 170,
      editable: true,
      editor: { type: 'select', multiple: true, options: TAG_OPTIONS, clipboard: 'label' },
      filterType: 'set',
    },
    {
      key: 'record',
      title: '記録値',
      width: 110,
      editable: true,
      editor: { type: 'text' },
      editorForRow: (row) => RECORD_EDITORS[row.recordKind],
      valueFormatter: ({ value, row }) => formatRecordV2(row, value),
    },
    { key: 'completedAt', title: '完了日時', width: 160, editable: true, editor: { type: 'datetime', defaultTime: '17:00', timeInput: true }, filterType: 'auto' },
    { key: 'hours', title: '工数', width: 80, align: 'right', editable: true, editor: { type: 'number', min: 0, integer: true }, aggFunc: 'sum' },
    { key: 'cost', title: '費用', width: 110, align: 'right', editable: true, editor: { type: 'number', min: 0 }, valueFormatter: yen, aggFunc: 'sum' },
  ]
}

export const canEditOrderCellV2 = (_rowIndex: number, _colIndex: number, row: WorkOrderV2, column: GridColumn<WorkOrderV2>) =>
  !(column.key === 'record' && row.recordKind === 'none')
