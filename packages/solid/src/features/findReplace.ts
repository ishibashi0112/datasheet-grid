// 追加(1.12.0 / 検索と置換): 検索バーの置換の段(find={{ replace: true }} / Ctrl+H / ハンドルの replaceNext / replaceAll)の
//   機能です。置換の段の状態と書き込みのコントローラ(core)と、▸・置換の段・「選んだ範囲だけ」の範囲の色の部品をシェルへ
//   渡します(React 版と同じ)。find の機能も要ります。
import { createFindReplaceController } from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/findReplaceController';
import { DEFAULT_FIND_REPLACE_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import { GridFindReplaceSection, GridFindReplaceToggle, GridFindScopeOverlay } from '../view/GridFindReplace';
import type { GridFeature, GridFeatureParts } from './types';

export const findReplaceFeature = {
  createFindReplaceController,
  FindReplaceToggle: GridFindReplaceToggle,
  FindReplaceSection: GridFindReplaceSection,
  FindScopeOverlay: GridFindScopeOverlay,
  localeText: DEFAULT_FIND_REPLACE_LOCALE_TEXT,
} satisfies GridFeatureParts<'findReplace'> as unknown as GridFeature<'findReplace'>;