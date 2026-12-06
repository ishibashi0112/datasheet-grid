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
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/pagination';
import type { DEFAULT_PAGINATION_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import { useFeatureLocaleText } from '../context/localeText';
import { createInputValue } from '../primitives/inputValue';

type GridPagerProps = {
  info: GridPaginationContext;
  // 'bar' = 既定の下部バーの右、'band' = 下部バーを出さない表の下の帯。
  variant: 'bar' | 'band';
  // 'bar' のとき、下部バーの左に件数が出ているか(縮める幅が変わる)。
  withCounts?: boolean | undefined;
};

export function GridPager(props: GridPagerProps) {
  const texts = useFeatureLocaleText<typeof DEFAULT_PAGINATION_LOCALE_TEXT>();
  const rangeText = createMemo(() => {
    const range = resolvePageRangeValues(props.info);
    return range === null ? texts().pageRangeEmpty : formatLocaleText(texts().pageRange, range);
  });
  // 番号のボタンと「…」(「…」は 2 つあり得るので、場所で名前を付ける)。
  const items = createMemo(() =>
    resolvePagerItems(props.info.page, props.info.pageCount).map((page, index) => ({
      key: page === null ? `gap-${index}` : `page-${page}`,
      page,
    })),
  );
  const choices = createMemo(() => resolvePageSizeChoices(props.info.pageSizeOptions, props.info.pageSize));
  const bindSize = createInputValue<HTMLSelectElement>(() => String(props.info.pageSize));
  // ページを替えたときだけ行の範囲を読み上げます(最初の値は読まない)。
  const [announcement, setAnnouncement] = createSignal('');
  let announcedKey: string | null = null;
  createEffect(
    () => [`${props.info.page}:${props.info.pageSize}`, rangeText()] as const,
    ([key, text]) => {
      if (announcedKey !== null && announcedKey !== key) {
        setAnnouncement(text);
      }
      announcedKey = key;
    },
  );
  return (
    <nav
      class={[
        'ssg-pager',
        `ssg-pager--${props.variant}`,
        { 'ssg-pager--with-counts': props.variant === 'bar' && (props.withCounts ?? true) },
      ]}
      aria-label={texts().paginationLabel}
    >
      <span class="ssg-pager-range">{rangeText()}</span>
      <span class="ssg-pager-pages">
        <button
          type="button"
          class="ssg-pager-button ssg-pager-button--prev"
          aria-label={texts().previousPage}
          data-ssg-tooltip={texts().previousPage}
          disabled={props.info.page <= 0}
          onClick={() => props.info.setPage(props.info.page - 1)}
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
        <span class="ssg-pager-status">
          {formatLocaleText(texts().pageOfPages, { page: props.info.page + 1, pageCount: props.info.pageCount })}
        </span>
        <button
          type="button"
          class="ssg-pager-button ssg-pager-button--next"
          aria-label={texts().nextPage}
          data-ssg-tooltip={texts().nextPage}
          disabled={props.info.page >= props.info.pageCount - 1}
          onClick={() => props.info.setPage(props.info.page + 1)}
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