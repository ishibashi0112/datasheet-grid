// 追加(1.17.0 / 見出しのフィルター欄): 見出しのフィルター欄(headerFilters)の機能です(React 版と同じ部品)。欄の打ちかけ・待ち・
//   キーのコントローラと欄のある列の選び方(core controllers/headerFilterController)、各ペインの欄の段の部品、欄の文言の既定を
//   渡します。列フィルターの記述子を読み書きするので、filtering の機能も要ります(無ければ欄の段は出ない)。機能セットに無い構成では
//   headerFilters を渡しても欄は出ません(開発時に警告)。
import {
  createHeaderFilterController,
  resolveHeaderFilterColumns,
  warnHeaderFiltersWithoutColumnFilter,
} from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/headerFilterController';
import { DEFAULT_HEADER_FILTERS_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import { GridHeaderFilterRow } from '../view/GridHeaderFilterRow';
import type { GridFeature, GridFeatureParts } from './types';

export const headerFiltersFeature = {
  createHeaderFilterController,
  resolveHeaderFilterColumns,
  warnHeaderFiltersWithoutColumnFilter,
  HeaderFilterRow: GridHeaderFilterRow,
  localeText: DEFAULT_HEADER_FILTERS_LOCALE_TEXT,
} satisfies GridFeatureParts<'headerFilters'> as unknown as GridFeature<'headerFilters'>;