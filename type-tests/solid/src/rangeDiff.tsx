// 1.13.0 で足した範囲の飾り(rangeDecorations)と差分の表示(trackChanges の baseline、ハンドルの goToNextChange /
//   goToPrevChange)の Solid 版の型。React 版と同じ書き方が通り、間違いが型エラーになることを確かめます。
import {
  SpreadsheetGrid,
  changeTrackingFeature,
  createSpreadsheetGrid,
  diffViewFeature,
  rangeDecorationsFeature,
} from '@ishibashi0112/spreadsheet-grid-solid';
import type { GridColumn, GridRangeDecoration, GridTrackChangesOptions, SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid-solid';
import { assertType, type Equal } from './expect.js';

type Product = { id: number; name: string; price: number | null };

declare const flag: boolean;
declare const columns: GridColumn<Product>[];
declare const lastMonth: Product[];

let handle: SpreadsheetGridHandle<Product> | undefined;

export const next = () => {
  const moved = handle?.goToNextChange();
  assertType<Equal<typeof moved, boolean | undefined>>();
  const back = handle?.goToPrevChange();
  assertType<Equal<typeof back, boolean | undefined>>();
};

const decorations: GridRangeDecoration[] = [{ id: 'review', rowKeys: [1], columnKeys: ['name'], label: '確認中', fill: flag ? undefined : true }];
// 型引数を省いた形では baseline を書けない(行の型を渡す。省いた形は 1.12 までの { rows } だけの設定のため)。
// @ts-expect-error
export const untypedDiff: GridTrackChangesOptions = { baseline: lastMonth };
const diff: GridTrackChangesOptions<Product> = { baseline: lastMonth, showRemoved: flag ? undefined : true, showOriginal: true };

export const grid = () => (
  <SpreadsheetGrid<Product>
    ref={(value) => {
      handle = value;
    }}
    rows={[]}
    columns={columns}
    rowKeyGetter={(row) => row.id}
    rangeDecorations={decorations}
    trackChanges={flag ? diff : { baseline: lastMonth, changedOnly: true }}
  />
);

// @ts-expect-error lineStyle は 'solid' か 'dashed'
export const badLine: GridRangeDecoration = { id: 'x', rowKeys: [], columnKeys: [], lineStyle: 'dotted' };

const LiteGrid = createSpreadsheetGrid({
  features: { changeTracking: changeTrackingFeature, diffView: diffViewFeature, rangeDecorations: rangeDecorationsFeature },
});
export const lite = () => (
  <LiteGrid rows={[] as Product[]} columns={columns} rowKeyGetter={(row) => row.id} trackChanges={{ baseline: lastMonth }} rangeDecorations={decorations} />
);
