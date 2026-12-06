import type { GridColumn, GridSpanRowsParams, GridColSpanContext, GridExportCellSpan, SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid/lite';
import type { GridColumn as FullColumn } from '@ishibashi0112/spreadsheet-grid';
type R = { id: string; dept: string; team: string; n: number };
const spanTeam = (p: GridSpanRowsParams<R>) => p.rowA.dept === p.rowB.dept && p.valueA === p.valueB;
const colSpanFn = (c: GridColSpanContext<R>): number => (c.row.n > 1 ? c.row.n : 1);
const cols: GridColumn<R>[] = [
  { key: 'dept', title: 'D', width: 100, spanRows: true },
  { key: 'team', title: 'T', width: 100, spanRows: spanTeam },
  { key: 'n', title: 'N', width: 100, colSpan: colSpanFn, spanRows: undefined },
  { key: 'n', title: 'N2', width: 100, colSpan: undefined },
];
const full: FullColumn<R>[] = cols;
// @ts-expect-error colSpan は数を返す
const bad: GridColumn<R> = { key: 'n', title: 'x', width: 1, colSpan: () => 'two' };
declare const h: SpreadsheetGridHandle<R>;
const d = h.getExportData({ includeCellSpans: true });
const s: GridExportCellSpan[] | undefined = d.cellSpans;
const first = s?.[0];
const n: number | undefined = first && first.row + first.col + first.rowSpan + first.colSpan;
// ctx の rowIndex / rowKey / column
const c2 = (c: GridColSpanContext<R>) => [c.rowIndex, c.rowKey, c.column.key, c.value] as const;
export { full, bad, n, c2 };
