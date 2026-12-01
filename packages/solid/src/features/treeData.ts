// 追加(1.9.0): ツリーデータ(treeData / onTreeRowOpenChange / ハンドルの setTreeRowOpen・expandAllTreeRows・collapseAllTreeRows・
//   revealRow)の機能です(React 版と同じ)。木の形・見せる行・親の集計・きょうだいの並び・開閉の適用(core logic/treeData。行の
//   並びの段とエンジンの付け替えが使う)と、木の列のセルの字下げと開閉の印・子を持つ行の集計のセルの部品(view/GridTreeCell)、
//   文言の既定を渡します。機能セットに無い構成では treeData は効かず(開発時に警告)、平らな表のままです。
import {
  buildTreeStructure,
  collectClosedTreeRowKeys,
  collectTreeAncestors,
  createTreeAutosizeLeadingWidth,
  createTreeCanEditCell,
  createTreeOpenResolver,
  describeTreeDataProblem,
  describeTreeStructureProblems,
  flattenTree,
  followTreeRowsAfterToggle,
  layoutTree,
  mapTreeViewRow,
  resolveTreeAggregates,
  resolveTreeDataProblems,
  resolveTreeVisibility,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/treeData';
import { DEFAULT_TREE_DATA_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import { GridTreeAggregateValue, GridTreeCellPrefix } from '../view/GridTreeCell';
import type { GridFeature, GridFeatureParts } from './types';

export const treeDataFeature = {
  buildTreeStructure,
  resolveTreeVisibility,
  resolveTreeAggregates,
  layoutTree,
  createTreeOpenResolver,
  flattenTree,
  mapTreeViewRow,
  collectClosedTreeRowKeys,
  collectTreeAncestors,
  followTreeRowsAfterToggle,
  createTreeCanEditCell,
  createTreeAutosizeLeadingWidth,
  resolveTreeDataProblems,
  describeTreeDataProblem,
  describeTreeStructureProblems,
  TreeCellPrefix: GridTreeCellPrefix,
  TreeAggregateValue: GridTreeAggregateValue,
  localeText: DEFAULT_TREE_DATA_LOCALE_TEXT,
} satisfies GridFeatureParts<'treeData'> as unknown as GridFeature<'treeData'>;
