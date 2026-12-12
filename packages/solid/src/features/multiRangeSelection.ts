// 追加(1.19.0 / 複数の範囲 multiRangeSelection): Ctrl / ⌘ + クリック・ドラッグで範囲を足す機能です(React 版の
//   features/multiRangeSelection.ts と同じ)。中身は core の engine/multiRangeSelection の部品(足した範囲の見張り・範囲のつなぎ方・
//   帯・下部バーの番地と件数・集計の対象・枠の置き場所・コピーできないときの案内)と文言の既定です。機能セットに無い構成では
//   multiRangeSelection を渡しても範囲は足せません(開発時に警告)。
import {
  createMultiRangeSelectionController,
  showMultiRangeUnavailableNotice,
} from '@ishibashi0112/spreadsheet-grid-core/internal/engine/multiRangeSelection';
import {
  createSelectionRangesLookup,
  findRangeBand,
  formatSelectionRangesLabel,
  classifyRangeClick,
  isInRuns,
  planRangeJoin,
  splitRangesIntoBands,
  summarizeSelectionRanges,
  summarizeSelectionRangesForBar,
  toRangeRects,
  toRangesAggregateTarget,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/multiRangeSelection';
import { fillRangesWithText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/multiRangeWrites';
import { resolveSelectionsPaneRects } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/selectionOverlayGeometry';
import { DEFAULT_MULTI_RANGE_SELECTION_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import type { GridFeature, GridFeatureParts } from './types';

// 部品は 1 つずつ並べます(core の multiRangeSelectionCore をモジュール直下で広げると、esbuild が副作用の有無を決められずに
//   残し、Solid 版の 1 つの dist では機能を入れない表にも部品が入っていた = 機能なしで +2KB ほど)。
export const multiRangeSelectionFeature = {
  createMultiRangeSelectionController,
  classifyRangeClick,
  toRangeRects,
  splitRangesIntoBands,
  findRangeBand,
  isInRuns,
  planRangeJoin,
  summarizeSelectionRanges,
  formatSelectionRangesLabel,
  fillRangesWithText,
  toRangesAggregateTarget,
  summarizeSelectionRangesForBar,
  createSelectionRangesLookup,
  resolveSelectionsPaneRects,
  showMultiRangeUnavailableNotice,
  localeText: DEFAULT_MULTI_RANGE_SELECTION_LOCALE_TEXT,
} satisfies GridFeatureParts<'multiRangeSelection'> as unknown as GridFeature<'multiRangeSelection'>;