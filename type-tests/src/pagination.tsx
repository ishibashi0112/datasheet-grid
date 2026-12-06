// 1.15.0 で足したページ送り(pagination / onPageChange、ハンドルの setPage / setPageSize / getPageInfo、状態の page / pageSize、
//   エクスポートの scope 'page'、renderBottomBar の ctx.pagination / ctx.loading)と読み込み中の表示(loading)の型。正しい書き方が通り、
//   間違いが型エラーになることを確かめます(`exactOptionalPropertyTypes` でも)。
import { useRef } from 'react';
import { SpreadsheetGrid } from '@ishibashi0112/spreadsheet-grid';
import { createSpreadsheetGrid, paginationFeature, standardFeatures, type GridFeature } from '@ishibashi0112/spreadsheet-grid/lite';
import type {
  GridColumn,
  GridPageInfo,
  GridPaginationContext,
  GridPaginationOptions,
  GridState,
  SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import { assertType, type Equal } from './expect.js';

type Product = { id: number; name: string; price: number | null };

declare const flag: boolean;
declare const columns: GridColumn<Product>[];
declare const saved: GridState;

assertType<Equal<typeof paginationFeature, GridFeature<'pagination'>>>();

export function usePages() {
  const ref = useRef<SpreadsheetGridHandle<Product>>(null);
  const go = () => {
    ref.current?.setPage(2);
    ref.current?.setPageSize(100);
    const info = ref.current?.getPageInfo();
    assertType<Equal<typeof info, GridPageInfo | null | undefined>>();
    const csv = ref.current?.exportCsv({ scope: 'page' });
    assertType<Equal<typeof csv, string | undefined>>();
    const page: number | undefined = ref.current?.getState().page;
    return page;
  };
  return { ref, go };
}

const options: GridPaginationOptions = {
  pageSize: flag ? undefined : 50,
  pageSizeOptions: flag ? false : [20, 50, 100],
  autoPageSize: flag ? undefined : true,
};

export const grid = (
  <SpreadsheetGrid<Product>
    rows={[]}
    columns={columns}
    rowKeyGetter={(row) => row.id}
    loading={flag ? undefined : true}
    pagination={flag ? options : true}
    onPageChange={(info) => {
      assertType<Equal<typeof info, GridPageInfo>>();
    }}
    initialState={{ ...saved, page: 3, pageSize: 20 }}
    renderBottomBar={(ctx) => {
      assertType<Equal<typeof ctx.pagination, GridPaginationContext | null | undefined>>();
      assertType<Equal<typeof ctx.loading, boolean | undefined>>();
      return ctx.pagination ? <button onClick={() => ctx.pagination?.setPage(0)}>{ctx.pagination.pageCount}</button> : null;
    }}
  />
);

// @ts-expect-error pageSize は数
export const badSize: GridPaginationOptions = { pageSize: '50' };
// @ts-expect-error pageSizeOptions は数の配列か false
export const badOptions: GridPaginationOptions = { pageSizeOptions: true };
// @ts-expect-error loading は boolean
export const badLoading = <SpreadsheetGrid<Product> rows={[]} columns={columns} loading="yes" />;
// @ts-expect-error page の prop は無い(ページはハンドルの setPage か initialState)
export const noPageProp = <SpreadsheetGrid<Product> rows={[]} columns={columns} pagination page={2} />;

// /lite の機能の部品
const LiteGrid = createSpreadsheetGrid({ features: { ...standardFeatures, pagination: paginationFeature } });
export const lite = <LiteGrid rows={[] as Product[]} columns={columns} pagination={{ pageSize: 20 }} loading />;
// @ts-expect-error 違うキーへは入れられない
export const badLite = createSpreadsheetGrid({ features: { export: paginationFeature } });