import type { ColumnFilterValue, GridColumn, GridHeaderFiltersOptions, ColumnFilterJoin, ColumnFilterSecond, SpreadsheetGridProps, TextColumnFilterValue, NumberSetColumnFilterValue } from '@ishibashi0112/spreadsheet-grid/lite';
import type { ColumnFilterValue as FullCFV, GridHeaderFiltersOptions as FullHFO } from '@ishibashi0112/spreadsheet-grid';
type Row = { a: string; n: number };
const ok1: GridColumn<Row> = { key: 'a', title: 'A', width: 100, filterType: 'text', headerFilter: { operators: true }, filterConditions: 2 };
const ok2: GridColumn<Row> = { key: 'a', title: 'A', width: 100, filterType: 'text', headerFilter: false, filterConditions: undefined, };
// @ts-expect-error filterConditions 3
const bad1: GridColumn<Row> = { key: 'a', title: 'A', width: 100, filterConditions: 3 };
// @ts-expect-error headerFilter true is not allowed on a column?
const maybe: GridColumn<Row> = { key: 'a', title: 'A', width: 100, headerFilter: true };
const j: ColumnFilterJoin = 'or';
const s: ColumnFilterSecond<{ mode: 'startsWith'; value: string }> = { join: j, condition: { mode: 'startsWith', value: 'x' } };
const t: ColumnFilterValue = { kind: 'text', value: 'x', mode: 'endsWith', second: { join: 'and', condition: { mode: 'blank' } } };
// @ts-expect-error set has no second
const setBad: ColumnFilterValue = { kind: 'set', values: ['a'], second: { join: 'or', condition: { mode: 'blank' } } };
// @ts-expect-error select has no second
const selBad: ColumnFilterValue = { kind: 'select', value: 'a', second: { join: 'or', condition: { mode: 'blank' } } };
const n: ColumnFilterValue = { kind: 'number', raw: '', parsed: { mode: 'comparison', operator: '<', value: 1 }, second: { join: 'or', condition: { mode: 'notBlank' } } };
// @ts-expect-error a number second condition cannot be a text condition
const nBad: ColumnFilterValue = { kind: 'number', raw: '', parsed: null, second: { join: 'or', condition: { mode: 'startsWith', value: 'x' } } };
const p: Pick<SpreadsheetGridProps<Row>, 'headerFilters' | 'headerFilterHeight' | 'filterConditions'> = { headerFilters: { operators: true }, headerFilterHeight: 30, filterConditions: 2 };
const o: GridHeaderFiltersOptions = { operators: undefined };
const full: FullCFV = t; const fullO: FullHFO = o;
export { ok1, ok2, bad1, maybe, s, setBad, selBad, n, nBad, p, full, fullO };
// narrowing: read second safely
export function toWhere(v: ColumnFilterValue) {
  if (v.kind === 'text' && v.second) { const m: string = v.second.condition.mode; return m + v.second.join; }
  if (v.kind === 'numberSet') { const x: NumberSetColumnFilterValue = v; return x.second?.condition; }
  const tv: TextColumnFilterValue | null = v.kind === 'text' ? v : null;
  return tv?.mode;
}
