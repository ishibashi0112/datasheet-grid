// 1.13.0 で足した範囲の飾り(rangeDecorations / GridRangeDecoration)と差分の表示(trackChanges の baseline / showRemoved /
//   changedOnly / showOriginal、ハンドルの goToNextChange / goToPrevChange)の型。正しい書き方が通り、間違いが型エラーになることを
//   確かめます(`exactOptionalPropertyTypes` でも)。
import { useRef } from 'react';
import { SpreadsheetGrid } from '@ishibashi0112/spreadsheet-grid';
import {
  changeTrackingFeature,
  createSpreadsheetGrid,
  diffViewFeature,
  rangeDecorationsFeature,
  type GridFeature,
} from '@ishibashi0112/spreadsheet-grid/lite';
import type { GridColumn, GridRangeDecoration, GridTrackChangesOptions, SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import { assertType, type Equal } from './expect.js';

type Product = { id: number; name: string; price: number | null };

declare const flag: boolean;
declare const columns: GridColumn<Product>[];
declare const lastMonth: Product[];

assertType<Equal<typeof diffViewFeature, GridFeature<'diffView'>>>();
assertType<Equal<typeof rangeDecorationsFeature, GridFeature<'rangeDecorations'>>>();

export function useChanges() {
  const ref = useRef<SpreadsheetGridHandle<Product>>(null);
  const next = () => {
    const moved = ref.current?.goToNextChange();
    assertType<Equal<typeof moved, boolean | undefined>>();
    const back = ref.current?.goToPrevChange();
    assertType<Equal<typeof back, boolean | undefined>>();
  };
  return { ref, next };
}

const decorations: GridRangeDecoration[] = [
  { id: 'review', rowKeys: [1, 2], columnKeys: ['name'], label: flag ? undefined : '確認中', color: '#d97706', fill: true },
  { id: 'dashed', rowKeys: ['a'], columnKeys: ['price'], lineStyle: flag ? 'dashed' : undefined },
];
// 型引数を省いた形では baseline を書けない(行の型を渡す。省いた形は 1.12 までの { rows } だけの設定のため)。
// @ts-expect-error
export const untypedDiff: GridTrackChangesOptions = { baseline: lastMonth };
const diff: GridTrackChangesOptions<Product> = {
  baseline: flag ? undefined : lastMonth,
  showRemoved: true,
  changedOnly: flag ? undefined : false,
  showOriginal: true,
};

export const grid = (
  <SpreadsheetGrid<Product>
    rows={[]}
    columns={columns}
    rowKeyGetter={(row) => row.id}
    rangeDecorations={flag ? decorations : undefined}
    trackChanges={flag ? diff : { baseline: lastMonth }}
  />
);

// @ts-expect-error lineStyle は 'solid' か 'dashed'
export const badLine: GridRangeDecoration = { id: 'x', rowKeys: [], columnKeys: [], lineStyle: 'dotted' };
// @ts-expect-error id が要る
export const noId: GridRangeDecoration = { rowKeys: [], columnKeys: [] };
// @ts-expect-error baseline は行の配列(型の違う行は入れられない)
export const badBaseline = <SpreadsheetGrid<Product> rows={[]} columns={columns} trackChanges={{ baseline: [{ code: 'x' }] }} />;

// /lite の機能の部品
const LiteGrid = createSpreadsheetGrid({
  features: { changeTracking: changeTrackingFeature, diffView: diffViewFeature, rangeDecorations: rangeDecorationsFeature },
});
export const lite = (
  <LiteGrid
    rows={[] as Product[]}
    columns={columns}
    rowKeyGetter={(row) => row.id}
    trackChanges={{ baseline: lastMonth, showRemoved: true }}
    rangeDecorations={decorations}
  />
);
// @ts-expect-error 違うキーへは入れられない
export const badLite = createSpreadsheetGrid({ features: { diffView: rangeDecorationsFeature } });
