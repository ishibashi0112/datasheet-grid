// 追加(1.16.0 / セルの結合 cellSpan): 列の spanRows(同じ値の続く行を縦に 1 つのセルに)と colSpan(セルが右の列も使う)の機能です
//   (React 版と同じ)。結合の表・選択の広げ方・書き込みのコントローラ(core engine/cellSpanController)と、行ごとの描き方・
//   アクティブセルとエディタの位置(core logic/cellSpanLayout)を渡します。機能セットに無い構成では結合せずに描き、開発時に警告します。
import { createCellSpanController } from '@ishibashi0112/spreadsheet-grid-core/internal/engine/cellSpanController';
import {
  createCellSpanLayoutResolver,
  resolveCellSpanPlacement,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cellSpanLayout';
import { hasCellSpanColumns } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cellSpans';
import type { GridFeature, GridFeatureParts } from './types';

export const cellSpanFeature = {
  createCellSpanController,
  createCellSpanLayoutResolver,
  resolveCellSpanPlacement,
  hasCellSpanColumns,
} satisfies GridFeatureParts<'cellSpan'> as unknown as GridFeature<'cellSpan'>;
