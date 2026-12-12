// 追加(1.19.0 / 複数の範囲 multiRangeSelection): Ctrl / ⌘ + クリック・ドラッグで範囲を足す機能です(React 版の
//   features/multiRangeSelection.ts と同じ)。中身は core の engine/multiRangeSelection の部品(足した範囲の見張り・範囲のつなぎ方・
//   帯・下部バーの番地と件数・集計の対象・枠の置き場所・コピーできないときの案内)と文言の既定です。機能セットに無い構成では
//   multiRangeSelection を渡しても範囲は足せません(開発時に警告)。
import { multiRangeSelectionCore } from '@ishibashi0112/spreadsheet-grid-core/internal/engine/multiRangeSelection';
import { DEFAULT_MULTI_RANGE_SELECTION_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import type { GridFeature, GridFeatureParts } from './types';

export const multiRangeSelectionFeature = {
  ...multiRangeSelectionCore,
  localeText: DEFAULT_MULTI_RANGE_SELECTION_LOCALE_TEXT,
} satisfies GridFeatureParts<'multiRangeSelection'> as unknown as GridFeature<'multiRangeSelection'>;