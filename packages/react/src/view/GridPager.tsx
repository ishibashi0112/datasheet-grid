// 追加(1.15.0 / ページ送り): ページ送りの部品です(機能 features/pagination の部品。公開しない = 引き継ぎ仕様の 9。利用側が
//   renderBottomBar で描くときは ctx の pagination を使う)。
//   - 既定の下部バーの右(variant 'bar')と、下部バーを出さない表の下の帯(variant 'band')に置きます。
//   - 並び: 「1–50 / 1234 行」・‹ 1 2 3 … 25 ›・「表示件数」の選ぶ欄。狭い表(CSS のコンテナクエリ。styles.css の
//     .ssg-pager)では「‹ 3 / 25 ›」に縮みます(前 / 次のボタンは同じ要素のまま、番号のボタン・行の範囲・表示件数を隠して
//     「3 / 25」を出す)。
//   - 読み上げ: <nav aria-label="ページ">、今のページのボタンに aria-current="page"。ページを替えたら行の範囲を aria-live で
//     読み上げます(最初の描画では読まない)。
import { useRef, useState, type ChangeEvent, type CSSProperties } from 'react';
import type { GridPaginationContext } from '../model/gridTypes';
import { cx } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cx';
import { keepPagerFocus } from '@ishibashi0112/spreadsheet-grid-core/internal/utils/pagerFocus';
import { formatLocaleText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeText';
import {
  resolvePageRangeValues,
  resolvePageSizeChoices,
  resolvePagerItems,
  resolvePagerSizerTexts,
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
  // 追加(1.15.0 の実アプリの点検): 読み込み中(行が無い間は行の範囲の所に「読み込み中」)。
  loading?: boolean;
};

export function GridPager({ info, localeTexts, variant, withCounts = true, loading = false }: GridPagerProps) {
  const { page, pageCount, pageSize, setPage, setPageSize } = info;
  const range = resolvePageRangeValues(info);
  // 変更(1.15.0 の実アプリの点検): 行が無いまま読み込んでいる間は「0 行」ではなく「読み込み中」。
  const rangeText =
    range === null
      ? loading
        ? localeTexts.loadingRows
        : localeTexts.pageRangeEmpty
      : formatLocaleText(localeTexts.pageRange, range);
  // 変更(1.15.0 の実アプリの点検 PG2-04 / PG3-02): 幅をページで変えません(行の範囲と「3 / 25」は一番長い文字の幅、番号の
  //   ボタンと「…」はページの数の桁の幅)。ページの番号の桁で幅が変わり、下部バーが 1 段と 2 段の間を行き来して(押す位置が
  //   動く・autoPageSize の 1 ページの行の数が変わる)いた。
  const sizer = resolvePagerSizerTexts(info, localeTexts);
  // ページを替えたときだけ行の範囲を読み上げます(前の描画のページを state に持つ = 描画中に前と比べる React の書き方)。
  //   変更(1.15.0 の実アプリの点検): 行が無い間(読み込み前・すべて外れた)と、行が届いて控えていたページへ移ったときは読み上げません
  //   (「0 行」を読み上げ、行が届くと initialState のページの範囲を読み上げていた)。
  const pageKey = info.rowCount === 0 ? '' : `${page}:${pageSize}`;
  const [announcedKey, setAnnouncedKey] = useState(pageKey);
  const [announcement, setAnnouncement] = useState('');
  if (announcedKey !== pageKey) {
    setAnnouncedKey(pageKey);
    if (announcedKey !== '' && pageKey !== '') {
      setAnnouncement(rangeText);
    }
  }
  const choices = resolvePageSizeChoices(info.pageSizeOptions, pageSize);
  const items = resolvePagerItems(page, pageCount);
  // 追加(1.15.0 の実アプリの点検 PG4-03): 端のページへ移って押した矢印が無効になったら、今のページのボタンへフォーカスを移す。
  const navRef = useRef<HTMLElement>(null);
  const onSizeChange = (event: ChangeEvent<HTMLSelectElement>) => {
    setPageSize(Number(event.currentTarget.value));
  };
  return (
    <nav
      ref={navRef}
      className={cx('ssg-pager', `ssg-pager--${variant}`, variant === 'bar' && withCounts && 'ssg-pager--with-counts')}
      aria-label={localeTexts.paginationLabel}
      style={{ '--ssg-pager-digits': sizer.digits } as CSSProperties}
    >
      <span className="ssg-pager-range" data-ssg-pager-sizer={sizer.range}>
        <span>{rangeText}</span>
      </span>
      <span className="ssg-pager-pages">
        <button
          type="button"
          className="ssg-pager-button ssg-pager-button--prev"
          aria-label={localeTexts.previousPage}
          data-ssg-tooltip={localeTexts.previousPage}
          disabled={page <= 0}
          onClick={() => {
            keepPagerFocus(navRef.current, 'prev');
            setPage(page - 1);
          }}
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
        <span className="ssg-pager-status" data-ssg-pager-sizer={sizer.status}>
          <span>{formatLocaleText(localeTexts.pageOfPages, { page: page + 1, pageCount })}</span>
        </span>
        <button
          type="button"
          className="ssg-pager-button ssg-pager-button--next"
          aria-label={localeTexts.nextPage}
          data-ssg-tooltip={localeTexts.nextPage}
          disabled={page >= pageCount - 1}
          onClick={() => {
            keepPagerFocus(navRef.current, 'next');
            setPage(page + 1);
          }}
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