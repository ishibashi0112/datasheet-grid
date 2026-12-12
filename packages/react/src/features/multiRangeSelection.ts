// 追加(1.19.0): 複数の範囲(multiRangeSelection)の機能です。Ctrl(Mac は ⌘)を押しながらクリック・ドラッグで範囲を足し、
//   足した範囲の枠・セルの印・下部バーの数・コピーのつなぎ方・すべての範囲への書き込みを渡します(core engine/multiRangeSelection
//   = 足した範囲の見張り・つなぎ方・帯・下部バーの数、logic/multiRangeWrites = 1 つの文字をすべての範囲へ書く)。機能セットに無い
//   構成では multiRangeSelection は効かず(開発時に警告)、範囲は 1 つのままです。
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