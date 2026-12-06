// 追加(1.15.0 / ページ送り pagination): 見た目の行を pageSize ごとに区切る機能です(React 版と同じ)。ページのコントローラ
//   (core engine/paginationController)・オプションと自動の大きさの解決(core logic/pagination)と、ページ送りの部品を渡します。
//   機能セットに無い構成では pagination は効かず(全部の行を 1 つの表で見せる)、開発時に警告します。読み込み中の表示(loading)は
//   本体です。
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