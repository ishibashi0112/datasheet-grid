// 追加(1.13.0 / 範囲の飾り rangeDecorations): 行と列のキーで決めた範囲の枠と名札の機能です(React 版と同じ)。範囲を今の表示の
//   位置の枠へ直す計算(core logic/rangeDecorations)と、枠と名札の部品を渡します。機能セットに無い構成では rangeDecorations は
//   効かず、開発時に警告します。
import { createRangeDecorationResolver } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/rangeDecorations';
import { GridRangeDecorationFrames } from '../view/GridRangeDecorations';
import type { GridFeature, GridFeatureParts } from './types';

export const rangeDecorationsFeature = {
  createRangeDecorationResolver,
  RangeDecorationFrames: GridRangeDecorationFrames,
} satisfies GridFeatureParts<'rangeDecorations'> as unknown as GridFeature<'rangeDecorations'>;