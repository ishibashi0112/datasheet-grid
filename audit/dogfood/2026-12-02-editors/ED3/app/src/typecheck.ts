import type { GridColumn, GridColumnEditor } from '@ishibashi0112/spreadsheet-grid'
type R = { id: number; n: number | null; s: string; arr: string[] }
export const cols: GridColumn<R>[] = [
  // 数値の項目に複数選択(型で止まるか)
  { key: 'n', title: 'n', width: 100, editor: { type: 'select', multiple: true, options: [] } },
  // 時刻の一覧を datetime に
  // @ts-expect-error picker list は time だけ
  { key: 's', title: 's', width: 100, editor: { type: 'datetime', picker: 'list' } },
  // @ts-expect-error timeInput は datetime だけ
  { key: 's', title: 's', width: 100, editor: { type: 'time', timeInput: true } },
  // @ts-expect-error calendar は date だけ
  { key: 's', title: 's', width: 100, editor: { type: 'time', picker: 'calendar' } },
  // multiple + allowFreeText(使えない組み合わせ)
  { key: 'arr', title: 'a', width: 100, editor: { type: 'select', multiple: true, options: [], allowFreeText: true } },
  // editorForRow
  { key: 'arr', title: 'a', width: 100, editorForRow: (row) => (row.id > 1 ? { type: 'select', multiple: true, options: [] } : undefined) },
  { key: 's', title: 's', width: 100, editor: { type: 'datetime', defaultTime: '9時' } },
]
export const e: GridColumnEditor<R> = { type: 'time', step: 0 }
