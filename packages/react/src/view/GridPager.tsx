// 追加(1.15.0 / ページ送り): ページ送りの部品です(機能 features/pagination の部品。公開しない = 引き継ぎ仕様の 9。利用側が
//   renderBottomBar で描くときは ctx の pagination を使う)。
//   - 既定の下部バーの右(variant 'bar')と、下部バーを出さない表の下の帯(variant 'band')に置きます。
//   - 並び: 「1–50 / 1234 行」・‹ 1 2 3 … 25 ›・「表示件数」の選ぶ欄。狭い表(CSS のコンテナクエリ。styles.css の
//     .ssg-pager)では「‹ 3 / 25 ›」に縮みます(前 / 次のボタンは同じ要素のまま、番号のボタン・行の範囲・表示件数を隠して
//     「3 / 25」を出す)。
//   - 読み上げ: <nav aria-label="ページ">、今のページのボタンに aria-current="page"。ページを替えたら行の範囲を aria-live で
//     読み上げます(最初の描画では読まない)。
import { useState, type ChangeEvent } from 'react';
import type { GridPaginationContext } from '../model/gridTypes';
import { cx } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cx';
import { formatLocaleText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeText';
import {
  resolvePageRangeValues,
  resolvePageSizeChoices,
  resolvePagerItems,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/pagination';
import type { FeatureLocaleText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeText';
import type { DEFAULT_PAGINATION_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';

// ページ送りの文言(本体の文言 + 機能の文言の既定)。
export type GridPagerTexts = FeatureLocaleText<typeof DEFAULT_PAGINATION_LOCALE_TEXT>;

type GridPagerProps = {
  info: GridPaginationContext;
  localeTexts: GridPagerTexts;
  // 'bar' = 既定の下部バーの右、'band' = 下部バーを出さない表の下の帯。
  variant: 'bar' | 'band';
  // 'bar' のとき、下部バーの左に件数が出ているか(縮める幅が変わる)。
  withCounts?: boolean;
};

export function GridPager({ info, localeTexts, variant, withCounts = true }: GridPagerProps) {
  const { page, pageCount, pageSize, setPage, setPageSize } = info;
  const range = resolvePageRangeValues(info);
  const rangeText = range === null ? localeTexts.pageRangeEmpty : formatLocaleText(localeTexts.pageRange, range);
  // ページを替えたときだけ行の範囲を読み上げます(前の描画のページを state に持つ = 描画中に前と比べる React の書き方)。
  const pageKey = `${page}:${pageSize}`;
  const [announcedKey, setAnnouncedKey] = useState(pageKey);
  const [announcement, setAnnouncement] = useState('');
  if (announcedKey !== pageKey) {
    setAnnouncedKey(pageKey);
    setAnnouncement(rangeText);
  }
  const choices = resolvePageSizeChoices(info.pageSizeOptions, pageSize);
  const items = resolvePagerItems(page, pageCount);
  const onSizeChange = (event: ChangeEvent<HTMLSelectElement>) => {
    setPageSize(Number(event.currentTarget.value));
  };
  return (
    <nav
      className={cx('ssg-pager', `ssg-pager--${variant}`, variant === 'bar' && withCounts && 'ssg-pager--with-counts')}
      aria-label={localeTexts.paginationLabel}
    >
      <span className="ssg-pager-range">{rangeText}</span>
      <span className="ssg-pager-pages">
        <button
          type="button"
          className="ssg-pager-button ssg-pager-button--prev"
          aria-label={localeTexts.previousPage}
          data-ssg-tooltip={localeTexts.previousPage}
          disabled={page <= 0}
          onClick={() => setPage(page - 1)}
        >
          <span aria-hidden="true">{'‹'}</span>
        </button>
        {items.map((item, index) =>
          item === null ? (
            <span key={`gap-${index}`} className="ssg-pager-gap" aria-hidden="true">
              {'…'}
            </span>
          ) : (
            <button
              key={item}
              type="button"
              className="ssg-pager-button ssg-pager-button--page"
              aria-label={formatLocaleText(localeTexts.goToPage, { page: item + 1 })}
              aria-current={item === page ? 'page' : undefined}
              onClick={() => setPage(item)}
            >
              {item + 1}
            </button>
          ),
        )}
        <span className="ssg-pager-status">
          {formatLocaleText(localeTexts.pageOfPages, { page: page + 1, pageCount })}
        </span>
        <button
          type="button"
          className="ssg-pager-button ssg-pager-button--next"
          aria-label={localeTexts.nextPage}
          data-ssg-tooltip={localeTexts.nextPage}
          disabled={page >= pageCount - 1}
          onClick={() => setPage(page + 1)}
        >
          <span aria-hidden="true">{'›'}</span>
        </button>
      </span>
      {choices.length > 0 ? (
        <label className="ssg-pager-size">
          <span className="ssg-pager-size-label">{localeTexts.pageSizeLabel}</span>
          <select className="ssg-pager-size-select" value={pageSize} onChange={onSizeChange}>
            {choices.map((choice) => (
              <option key={choice} value={choice}>
                {choice}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <span className="ssg-visually-hidden" aria-live="polite" aria-atomic="true">
        {announcement}
      </span>
    </nav>
  );
}