// 追加(1.12.0 / 検索と置換): 検索バーの置換の段(find={{ replace: true }} / Ctrl+H / ハンドルの replaceNext / replaceAll)の
//   機能です。find の機能も要ります(置換は検索の当たりを置き換える)。
import { createFindReplaceController } from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/findReplaceController';
import { DEFAULT_FIND_REPLACE_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import { GridFindReplaceSection, GridFindReplaceToggle, GridFindScopeOverlay } from '../view/GridFindReplace';
import type { GridFeature, GridFeatureParts } from './types';

export const findReplaceFeature = {
  createFindReplaceController,
  FindReplaceToggle: GridFindReplaceToggle,
  FindReplaceSection: GridFindReplaceSection,
  FindScopeOverlay: GridFindScopeOverlay,
  // この機能だけが使う文言の既定(シェルが本体の既定に重ねる)。
  localeText: DEFAULT_FIND_REPLACE_LOCALE_TEXT,
} satisfies GridFeatureParts<'findReplace'> as unknown as GridFeature<'findReplace'>;