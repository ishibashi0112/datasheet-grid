import type { GridColumn, GridColumnEditor } from '@ishibashi0112/spreadsheet-grid';
type R = { id: number; t: string | null; tags: string[] };
const ok: GridColumn<R>[] = [
  { key: 't', width: 1, editor: { type: 'time', step: 15, picker: 'list', strict: true } },
  { key: 't', width: 1, editor: { type: 'datetime', defaultTime: '09:00', timeInput: true, step: 30, strict: true } },
  { key: 't', width: 1, editor: { type: 'date', picker: 'calendar', strict: true } },
  { key: 'tags', width: 1, editor: { type: 'select', multiple: true, options: [{ value: 'a', label: 'A' }] } },
  { key: 't', width: 1, editorForRow: (row) => (row.id > 1 ? { type: 'time' } : undefined) },
];
const bad: GridColumn<R>[] = [
  // @ts-expect-error time に calendar は無い
  { key: 't', width: 1, editor: { type: 'time', picker: 'calendar' } },
  // @ts-expect-error date に step は無い
  { key: 't', width: 1, editor: { type: 'date', step: 15 } },
  // @ts-expect-error time に defaultTime は無い
  { key: 't', width: 1, editor: { type: 'time', defaultTime: '09:00' } },
  // @ts-expect-error datetime に picker は無い
  { key: 't', width: 1, editor: { type: 'datetime', picker: 'list' } },
];
const e: GridColumnEditor<R> | undefined = undefined;
// editorForRow の戻り値に null は?
const nul: GridColumn<R> = { key: 't', width: 1, editorForRow: () => null as unknown as undefined };
// 'HH:mm' 以外の defaultTime は型で弾かない?
const dt: GridColumn<R> = { key: 't', width: 1, editor: { type: 'datetime', defaultTime: '9時' } };
export { ok, bad, e, nul, dt };
