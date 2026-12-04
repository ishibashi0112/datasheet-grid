// 追加(1.13.0 / 差分の表示): trackChanges の baseline の機能です(React 版と同じ)。今の行と baseline を突き合わせるランナー
//   (core controllers/rowDiffer。大きな表は時間分割)、削除の行の差し込みと「変更のある行だけ」の段(core engine/diffStage)、
//   変更を順に回る所(core logic/changeNavigation)と、差分の言い方の文字・下部バーの件数と ▲ ▼ の部品・文言の既定を渡します。
//   比べた結果の印とツールチップは変更の追跡(changeTracking の機能)と同じ仕組みで出すので、その機能も要ります。機能セットに
//   無い構成では baseline は効かず(1.8.0 の変更の追跡になる)、開発時に警告します。
import { createRowDiffer } from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/rowDiffer';
import { createDiffStage } from '@ishibashi0112/spreadsheet-grid-core/internal/engine/diffStage';
import { collectChangeTargets } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/changeNavigation';
import {
  describeChangeNavTarget,
  describeDiffCell,
  formatDiffOriginalText,
  formatDiffSummaryParts,
  nextChangeNavAnnouncement,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/diffView';
import { DEFAULT_DIFF_VIEW_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import { GridDiffBarChip } from '../view/GridDiffBar';
import type { GridFeature, GridFeatureParts } from './types';

export const diffViewFeature = {
  createRowDiffer,
  createDiffStage,
  collectChangeTargets,
  describeDiffCell,
  formatDiffOriginalText,
  formatDiffSummaryParts,
  describeChangeNavTarget,
  nextChangeNavAnnouncement,
  DiffBarChip: GridDiffBarChip,
  localeText: DEFAULT_DIFF_VIEW_LOCALE_TEXT,
} satisfies GridFeatureParts<'diffView'> as unknown as GridFeature<'diffView'>;