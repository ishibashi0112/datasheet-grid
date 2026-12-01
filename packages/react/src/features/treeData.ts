// 追加(1.9.0): ツリーデータ(treeData / onTreeRowOpenChange / ハンドルの setTreeRowOpen・expandAllTreeRows・collapseAllTreeRows・
//   revealRow)の機能です。木の形・見せる行・親の集計・きょうだいの並び・開閉の適用(core engine/treeStage = 行の並びの段と、
//   logic/treeData のエンジンの付け替え)と、木の列のセルの字下げと開閉の印・子を持つ行の集計のセルの部品、文言の既定を渡します。
//   機能セットに無い構成では treeData は効かず(開発時に警告)、平らな表のままです。
import {
  collectTreeAncestors,
  describeTreeDataProblem,
  describeTreeStructureProblems,
  followTreeRowsAfterToggle,
  resolveTreeDataProblems,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/treeData';
import { createTreeStage } from '@ishibashi0112/spreadsheet-grid-core/internal/engine/treeStage';
import { DEFAULT_TREE_DATA_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import { GridTreeAggregateValue, GridTreeCellPrefix } from '../view/GridTreeCell';
import type { GridFeature, GridFeatureParts } from './types';

export const treeDataFeature = {
  createTreeStage,
  collectTreeAncestors,
  followTreeRowsAfterToggle,
  resolveTreeDataProblems,
  describeTreeDataProblem,
  describeTreeStructureProblems,
  TreeCellPrefix: GridTreeCellPrefix,
  TreeAggregateValue: GridTreeAggregateValue,
  localeText: DEFAULT_TREE_DATA_LOCALE_TEXT,
} satisfies GridFeatureParts<'treeData'> as unknown as GridFeature<'treeData'>;