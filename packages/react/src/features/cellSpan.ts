// 追加(1.16.0): セルの結合(列の spanRows / colSpan)の機能です。同じ値が続くセルを縦に、colSpan の関数で横に結び、1 つの
//   セルとして描きます(core engine/cellSpanController = 結合の表・選択の広げ方・キー・書き込みの決まり、logic/cellSpanLayout =
//   行ごとの描き方)。機能セットに無い構成では spanRows / colSpan は効かず(開発時に警告)、ふつうのセルで描きます。
import { createCellSpanController } from '@ishibashi0112/spreadsheet-grid-core/internal/engine/cellSpanController';
import {
  createCellSpanLayoutResolver,
  resolveCellSpanPlacement,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cellSpanLayout';
import type { GridFeature, GridFeatureParts } from './types';

export const cellSpanFeature = {
  createCellSpanController,
  createCellSpanLayoutResolver,
  resolveCellSpanPlacement,
} satisfies GridFeatureParts<'cellSpan'> as unknown as GridFeature<'cellSpan'>;