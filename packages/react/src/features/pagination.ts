// 追加(1.15.0): ページ送り(pagination / onPageChange / ハンドルの setPage / setPageSize / getPageInfo)の機能です。見た目の行を
//   pageSize ごとに区切って今のページだけを描き(core engine/paginationController = 行モデルの包みとページの状態)、既定の下部
//   バーの右(下部バーを出さない表では表の下の帯)にページ送りの部品を出します。機能セットに無い構成では pagination は効かず
//   (開発時に警告)、全部の行を描きます。
import { createPaginationController } from '@ishibashi0112/spreadsheet-grid-core/internal/engine/paginationController';
import {
  resolveAutoPageSize,
  resolvePaginationOptions,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/pagination';
import { DEFAULT_PAGINATION_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import { GridPager } from '../view/GridPager';
import type { GridFeature, GridFeatureParts } from './types';

export const paginationFeature = {
  createPaginationController,
  resolvePaginationOptions,
  resolveAutoPageSize,
  Pager: GridPager,
  localeText: DEFAULT_PAGINATION_LOCALE_TEXT,
} satisfies GridFeatureParts<'pagination'> as unknown as GridFeature<'pagination'>;