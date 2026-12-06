// 1.16.0 で足したセルの結合(列の spanRows / colSpan、エクスポートの includeCellSpans / cellSpans、/lite の cellSpanFeature)の型。
//   正しい書き方が通り、間違いが型エラーになることを確かめます(`exactOptionalPropertyTypes` でも)。
import { useRef } from 'react';
import { SpreadsheetGrid } from '@ishibashi0112/spreadsheet-grid';
import { cellSpanFeature, createSpreadsheetGrid, standardFeatures, type GridFeature } from '@ishibashi0112/spreadsheet-grid/lite';
import type {
  GridColSpanContext,
  GridColumn,
  GridExportCellSpan,
  GridRowKey,
  GridSpanRowsParams,
  SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import { assertType, type Equal } from './expect.js';

type Member = { id: number; dept: string; team: string; name: string; memo: string; kind: 'member' | 'subtotal' };

declare const flag: boolean;

assertType<Equal<typeof cellSpanFeature, GridFeature<'cellSpan'>>>();

export const columns: GridColumn<Member>[] = [
  { key: 'dept', title: '部署', width: 120, spanRows: true },
  { key: 'other', title: 'ほか', width: 80, spanRows: flag ? undefined : false },
  {
    key: 'team',
    title: 'チーム',
    width: 120,
    spanRows: (params) => {
      assertType<Equal<typeof params, GridSpanRowsParams<Member>>>();
      assertType<Equal<typeof params.rowA, Member>>();
      assertType<Equal<typeof params.valueA, unknown>>();
      return params.rowA.dept === params.rowB.dept && params.valueA === params.valueB;
    },
  },
  {
    key: 'memo',
    title: 'メモ',
    width: 200,
    colSpan: (ctx) => {
      assertType<Equal<typeof ctx, GridColSpanContext<Member>>>();
      assertType<Equal<typeof ctx.rowKey, GridRowKey>>();
      assertType<Equal<typeof ctx.rowIndex, number>>();
      return ctx.row.kind === 'subtotal' ? 2 : 1;
    },
  },
  { key: 'name', title: '名前', width: 120, colSpan: flag ? undefined : () => 1 },
];

// @ts-expect-error spanRows は boolean か関数(文字は不可)
export const badSpanRows: GridColumn<Member> = { key: 'dept', title: '部署', width: 120, spanRows: 'auto' };
// @ts-expect-error spanRows の関数は boolean を返す
export const badSpanRowsReturn: GridColumn<Member> = { key: 'dept', title: '部署', width: 120, spanRows: () => 1 };
// @ts-expect-error colSpan は数を返す関数(数そのものは不可)
export const badColSpan: GridColumn<Member> = { key: 'memo', title: 'メモ', width: 200, colSpan: 2 };
// @ts-expect-error colSpan の関数は数を返す
export const badColSpanReturn: GridColumn<Member> = { key: 'memo', title: 'メモ', width: 200, colSpan: () => true };

export function useSpans() {
  const ref = useRef<SpreadsheetGridHandle<Member>>(null);
  const read = () => {
    const data = ref.current?.getExportData({ includeCellSpans: flag ? undefined : true });
    assertType<Equal<NonNullable<typeof data>['cellSpans'], GridExportCellSpan[] | undefined>>();
    const first = data?.cellSpans?.[0];
    return first ? first.row + first.col + first.rowSpan + first.colSpan : 0;
  };
  return { ref, read };
}

export const grid = <SpreadsheetGrid<Member> rows={[]} columns={columns} rowKeyGetter={(row) => row.id} />;

// /lite の機能の部品
const LiteGrid = createSpreadsheetGrid({ features: { ...standardFeatures, cellSpan: cellSpanFeature } });
export const lite = <LiteGrid rows={[] as Member[]} columns={columns} />;
// @ts-expect-error 違うキーへは入れられない
export const badLite = createSpreadsheetGrid({ features: { export: cellSpanFeature } });