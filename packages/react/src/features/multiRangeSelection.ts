// 追加(1.19.0): 複数の範囲(multiRangeSelection)の機能です。Ctrl(Mac は ⌘)を押しながらクリック・ドラッグで範囲を足し、
//   足した範囲の枠・セルの印・下部バーの数・コピーのつなぎ方・すべての範囲への書き込みを渡します(core engine/multiRangeSelection
//   = 足した範囲の見張り・つなぎ方・帯・下部バーの数、logic/multiRangeWrites = 1 つの文字をすべての範囲へ書く)。機能セットに無い
//   構成では multiRangeSelection は効かず(開発時に警告)、範囲は 1 つのままです。
import { multiRangeSelectionCore } from '@ishibashi0112/spreadsheet-grid-core/internal/engine/multiRangeSelection';
import { DEFAULT_MULTI_RANGE_SELECTION_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import type { GridFeature, GridFeatureParts } from './types';

export const multiRangeSelectionFeature = {
  ...multiRangeSelectionCore,
  localeText: DEFAULT_MULTI_RANGE_SELECTION_LOCALE_TEXT,
} satisfies GridFeatureParts<'multiRangeSelection'> as unknown as GridFeature<'multiRangeSelection'>;