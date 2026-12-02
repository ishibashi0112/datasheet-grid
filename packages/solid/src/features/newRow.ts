// 追加(1.10.0): 入力行(newRow / ハンドルの focusNewRow)の機能です(React 版と同じ)。表の最後に空の入力行を出し、そこに打つと
//   行が増えます(core engine/newRowController = 行モデルに入力行を足し、下書きを持ち、行を出たときに rows の末尾へ足す)。空の
//   入力行の文字の決まり(core logic/newRow)と文言の既定を渡します。機能セットに無い構成では newRow は効かず(開発時に警告)、
//   入力行は出ません。
import { createNewRowController } from '@ishibashi0112/spreadsheet-grid-core/internal/engine/newRowController';
import { resolveNewRowPlaceholder } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/newRow';
import { DEFAULT_NEW_ROW_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import type { GridFeature, GridFeatureParts } from './types';

export const newRowFeature = {
  createNewRowController,
  resolveNewRowPlaceholder,
  localeText: DEFAULT_NEW_ROW_LOCALE_TEXT,
} satisfies GridFeatureParts<'newRow'> as unknown as GridFeature<'newRow'>;