// 追加(1.18.0 / 右クリックの標準の項目): 右クリックメニューの標準の項目(切り取り・コピー・貼り付け・行の挿入と削除・内容を消す・
//   メモ・この値で絞り込む・並べ替え・変更の取り消し)の機能です(React 版の features/standardContextMenu.ts と同じ)。中身は core の
//   engine/standardContextMenu(名前 → 項目と押したときの動き)と、表として使える項目の決め方(resolveStandardContextMenuAvailability)、
//   キーの表示に使う Mac の判定です。メニューの窓は contextMenu の機能なので、そちらも要ります。機能セットに無い構成では
//   params.defaultItems は空で、enableContextMenu="standard" でも標準の項目は出ません(開発時に警告)。
import {
  createStandardContextMenu,
  resolveStandardContextMenuAvailability,
} from '@ishibashi0112/spreadsheet-grid-core/internal/engine/standardContextMenu';
import { isMacPlatform } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/contextMenuItems';
import { DEFAULT_STANDARD_CONTEXT_MENU_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import type { GridFeature, GridFeatureParts } from './types';

export const standardContextMenuFeature = {
  localeText: DEFAULT_STANDARD_CONTEXT_MENU_LOCALE_TEXT,
  createStandardContextMenu,
  resolveStandardContextMenuAvailability,
  isMacPlatform,
} satisfies GridFeatureParts<'standardContextMenu'> as unknown as GridFeature<'standardContextMenu'>;