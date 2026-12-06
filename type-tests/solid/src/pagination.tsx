// 1.15.0 で足したページ送り(pagination / onPageChange、ハンドルの setPage / setPageSize / getPageInfo)と読み込み中の表示(loading)の
//   Solid 版の型。React 版と同じ書き方が通り、間違いが型エラーになることを確かめます。
import { SpreadsheetGrid, createSpreadsheetGrid, paginationFeature } from '@ishibashi0112/spreadsheet-grid-solid';
import type {
  GridColumn,
  GridPageInfo,
  GridPaginationContext,
  GridPaginationOptions,
  SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid-solid';
import { assertType, type Equal } from './expect.js';

type Product = { id: number; name: string; price: number | null };

declare const flag: boolean;
declare const columns: GridColumn<Product>[];

let handle: SpreadsheetGridHandle<Product> | undefined;

export const go = () => {
  handle?.setPage(1);
  handle?.setPageSize(20);
  const info = handle?.getPageInfo();
  assertType<Equal<typeof info, GridPageInfo | null | undefined>>();
};

const options: GridPaginationOptions = { pageSize: 50, pageSizeOptions: flag ? false : [20, 50], autoPageSize: flag ? undefined : false };

export const grid = () => (
  <SpreadsheetGrid<Product>
    ref={(value) => {
      handle = value;
    }}
    rows={[]}
    columns={columns}
    rowKeyGetter={(row) => row.id}
    loading={flag}
    pagination={flag ? options : true}
    onPageChange={(info) => {
      assertType<Equal<typeof info, GridPageInfo>>();
    }}
    renderBottomBar={(ctx) => {
      assertType<Equal<typeof ctx.pagination, GridPaginationContext | null | undefined>>();
      return <span>{ctx.pagination?.pageCount}</span>;
    }}
  />
);

// @ts-expect-error pageSize は数
export const badSize: GridPaginationOptions = { pageSize: '50' };

const LiteGrid = createSpreadsheetGrid({ features: { pagination: paginationFeature } });
export const lite = () => <LiteGrid rows={[] as Product[]} columns={columns} pagination loading />;