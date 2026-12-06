// 1.16.0 で足したセルの結合(列の spanRows / colSpan、エクスポートの includeCellSpans / cellSpans、cellSpanFeature)の Solid 版の型。
//   React 版と同じ書き方が通り、間違いが型エラーになることを確かめます。
import { SpreadsheetGrid, cellSpanFeature, createSpreadsheetGrid } from '@ishibashi0112/spreadsheet-grid-solid';
import type {
  GridColSpanContext,
  GridColumn,
  GridExportCellSpan,
  GridSpanRowsParams,
  SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid-solid';
import { assertType, type Equal } from './expect.js';

type Member = { id: number; dept: string; team: string; memo: string; kind: 'member' | 'subtotal' };

declare const flag: boolean;

let handle: SpreadsheetGridHandle<Member> | undefined;

export const columns: GridColumn<Member>[] = [
  { key: 'dept', title: '部署', width: 120, spanRows: true },
  {
    key: 'team',
    title: 'チーム',
    width: 120,
    spanRows: (params) => {
      assertType<Equal<typeof params, GridSpanRowsParams<Member>>>();
      return params.rowA.dept === params.rowB.dept && params.valueA === params.valueB;
    },
  },
  {
    key: 'memo',
    title: 'メモ',
    width: 200,
    colSpan: (ctx) => {
      assertType<Equal<typeof ctx, GridColSpanContext<Member>>>();
      return ctx.row.kind === 'subtotal' ? 2 : 1;
    },
  },
];

// @ts-expect-error colSpan は数を返す関数(数そのものは不可)
export const badColSpan: GridColumn<Member> = { key: 'memo', title: 'メモ', width: 200, colSpan: 2 };

export const read = () => {
  const data = handle?.getExportData({ includeCellSpans: flag ? undefined : true });
  assertType<Equal<NonNullable<typeof data>['cellSpans'], GridExportCellSpan[] | undefined>>();
};

export const grid = () => (
  <SpreadsheetGrid<Member>
    ref={(value) => {
      handle = value;
    }}
    rows={[]}
    columns={columns}
    rowKeyGetter={(row) => row.id}
  />
);

const LiteGrid = createSpreadsheetGrid({ features: { cellSpan: cellSpanFeature } });
export const lite = () => <LiteGrid rows={[] as Member[]} columns={columns} />;