// 追加(1.15.0 / ページ送り): ページ送りの部品(機能 features/pagination の部品。公開しない)。React 版の view/GridPager.tsx と
//   同じ DOM と class: 既定の下部バーの右(variant 'bar')と、下部バーを出さない表の下の帯(variant 'band')に置き、並びは
//   「1–50 / 1234 行」・‹ 1 2 3 … 25 ›・「表示件数」。狭い表では CSS のコンテナクエリで「‹ 3 / 25 ›」に縮みます。ページを替えたら
//   行の範囲を aria-live で読み上げます(最初の描画では読まない)。
import { For, Show, createMemo, createSignal, createEffect } from 'solid-js';
import type { GridPaginationContext } from '@ishibashi0112/spreadsheet-grid-core';
import { formatLocaleText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeText';
import {
  resolvePageRangeValues,
  resolvePageSizeChoices,
  resolvePagerItems,
  resolvePagerSizerTexts,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/pagination';
import type { DEFAULT_PAGINATION_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import { keepPagerFocus } from '@ishibashi0112/spreadsheet-grid-core/internal/utils/pagerFocus';
import { useFeatureLocaleText } from '../context/localeText';
import { createInputValue } from '../primitives/inputValue';

type GridPagerProps = {
  info: GridPaginationContext;
  // 'bar' = 既定の下部バーの右、'band' = 下部バーを出さない表の下の帯。
  variant: 'bar' | 'band';
  // 'bar' のとき、下部バーの左に件数が出ているか(縮める幅が変わる)。
  withCounts?: boolean | undefined;
  // 追加(1.15.0 の実アプリの点検): 読み込み中(行が無い間は行の範囲の所に「読み込み中」)。
  loading?: boolean | undefined;
};

export function GridPager(props: GridPagerProps) {
  const texts = useFeatureLocaleText<typeof DEFAULT_PAGINATION_LOCALE_TEXT>();
  const rangeText = createMemo(() => {
    const range = resolvePageRangeValues(props.info);
    // 変更(1.15.0 の実アプリの点検): 行が無いまま読み込んでいる間は「0 行」ではなく「読み込み中」(React 版と同じ)。
    if (range === null) {
      return props.loading === true ? texts().loadingRows : texts().pageRangeEmpty;
    }
    return formatLocaleText(texts().pageRange, range);
  });
  // 番号のボタンと「…」(「…」は 2 つあり得るので、場所で名前を付ける)。
  const items = createMemo(() =>
    resolvePagerItems(props.info.page, props.info.pageCount).map((page, index) => ({
      key: page === null ? `gap-${index}` : `page-${page}`,
      page,
    })),
  );
  // 変更(1.15.0 の実アプリの点検 PG2-04 / PG3-02): 幅をページで変えない見本の文字と番号の桁(React 版と同じ)。
  const sizer = createMemo(() => resolvePagerSizerTexts(props.info, texts()));
  const choices = createMemo(() => resolvePageSizeChoices(props.info.pageSizeOptions, props.info.pageSize));
  const bindSize = createInputValue<HTMLSelectElement>(() => String(props.info.pageSize));
  // ページを替えたときだけ行の範囲を読み上げます(最初の値は読まない)。
  //   変更(1.15.0 の実アプリの点検): 行が無い間と、行が届いて控えていたページへ移ったときは読み上げません(React 版と同じ)。
  const [announcement, setAnnouncement] = createSignal('');
  let announcedKey: string | null = null;
  createEffect(
    () => [props.info.rowCount === 0 ? '' : `${props.info.page}:${props.info.pageSize}`, rangeText()] as const,
    ([key, text]) => {
      if (announcedKey !== null && announcedKey !== key && announcedKey !== '' && key !== '') {
        setAnnouncement(text);
      }
      announcedKey = key;
    },
  );
  // 追加(1.15.0 の実アプリの点検 PG4-03): 端のページへ移って押した矢印が無効になったら、今のページのボタンへフォーカスを移す
  //   (React 版と同じ)。
  let navElement: HTMLElement | undefined;
  return (
    <nav
      ref={(element) => {
        navElement = element;
      }}
      class={[
        'ssg-pager',
        `ssg-pager--${props.variant}`,
        { 'ssg-pager--with-counts': props.variant === 'bar' && (props.withCounts ?? true) },
      ]}
      aria-label={texts().paginationLabel}
      style={{ '--ssg-pager-digits': String(sizer().digits) }}
    >
      <span class="ssg-pager-range" data-ssg-pager-sizer={sizer().range}>
        <span>{rangeText()}</span>
      </span>
      <span class="ssg-pager-pages">
        <button
          type="button"
          class="ssg-pager-button ssg-pager-button--prev"
          aria-label={texts().previousPage}
          data-ssg-tooltip={texts().previousPage}
          disabled={props.info.page <= 0}
          onClick={() => {
            keepPagerFocus(navElement, 'prev');
            props.info.setPage(props.info.page - 1);
          }}
        >
          <span aria-hidden="true">{'‹'}</span>
        </button>
        <For each={items()} keyed={(item) => item.key}>
          {(item) => (
            <Show
              when={item().page !== null}
              fallback={
                <span class="ssg-pager-gap" aria-hidden="true">
                  {'…'}
                </span>
              }
            >
              <button
                type="button"
                class="ssg-pager-button ssg-pager-button--page"
                aria-label={formatLocaleText(texts().goToPage, { page: (item().page ?? 0) + 1 })}
                aria-current={item().page === props.info.page ? 'page' : undefined}
                onClick={() => props.info.setPage(item().page ?? 0)}
              >
                {(item().page ?? 0) + 1}
              </button>
            </Show>
          )}
        </For>
        <span class="ssg-pager-status" data-ssg-pager-sizer={sizer().status}>
          <span>{formatLocaleText(texts().pageOfPages, { page: props.info.page + 1, pageCount: props.info.pageCount })}</span>
        </span>
        <button
          type="button"
          class="ssg-pager-button ssg-pager-button--next"
          aria-label={texts().nextPage}
          data-ssg-tooltip={texts().nextPage}
          disabled={props.info.page >= props.info.pageCount - 1}
          onClick={() => {
            keepPagerFocus(navElement, 'next');
            props.info.setPage(props.info.page + 1);
          }}
        >
          <span aria-hidden="true">{'›'}</span>
        </button>
      </span>
      <Show when={choices().length > 0}>
        <label class="ssg-pager-size">
          <span class="ssg-pager-size-label">{texts().pageSizeLabel}</span>
          <select
            ref={bindSize}
            class="ssg-pager-size-select"
            onChange={(event) => props.info.setPageSize(Number(event.currentTarget.value))}
          >
            {/* 変更(1.15.0 のレビュー): 選んだ件数の項目に selected(選択肢が後から描かれると select の value が先頭に戻っていた)。 */}
            <For each={choices()}>
              {(choice) => (
                <option value={String(choice)} selected={choice === props.info.pageSize}>
                  {choice}
                </option>
              )}
            </For>
          </select>
        </label>
      </Show>
      <span class="ssg-visually-hidden" aria-live="polite" aria-atomic="true">
        {announcement()}
      </span>
    </nav>
  );
}