// 追加(1.11.0 / カレンダーの日付・日時のエディタ): エディタの下に出すカレンダーの中身(遅れて読み込む部品)。React 版の
//   view/DateEditorCalendar.tsx と同じ DOM と class。状態と操作は core controllers/dateTimeEditorController(押したときはそこへ渡す
//   だけ)。ボタンはフォーカスを取らず(tabIndex -1)、日時の時刻の入力欄(timeInput)だけはフォーカスを取ります。
import { For, Show, createMemo, createRenderEffect, untrack } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { formatDateKey } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/filtering';
import {
  buildCalendarDayCells,
  buildYearGrid,
  yearGridStart,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/datePickerCalendar';
import { formatLocaleText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeText';
import type {
  DateTimeEditorController,
  DateTimeEditorSnapshot,
} from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/dateTimeEditorController';
import { usePopupLocaleText } from '../context/localeText';

export type DateEditorCalendarProps = {
  controller: DateTimeEditorController;
  snapshot: DateTimeEditorSnapshot;
  timeInput: boolean;
  timeInputLabel: string;
  onTimeKeyDown?: ((event: KeyboardEvent & { currentTarget: HTMLInputElement }) => void) | undefined;
  onTimeBlur?: ((event: FocusEvent) => void) | undefined;
  // 知らせ(読めない文字・検査で拒まれた)。カレンダーの一番上に出す。
  notice: JSX.Element;
};

export function DateEditorCalendar(props: DateEditorCalendarProps) {
  const texts = usePopupLocaleText();
  const todayKey = formatDateKey(new Date());
  // 年と月は値が変わったときだけ知らせます(打つたびに替わる snapshot で日の一覧を作り直さない。ED5-03)。
  const year = createMemo(() => props.snapshot.calendarYear);
  const month = createMemo(() => props.snapshot.calendarMonth);
  const view = () => props.snapshot.calendarView;
  const title = createMemo(() =>
    view() === 'days'
      ? formatLocaleText(texts().calendarTitle, { year: year(), month: month() + 1 })
      : view() === 'months'
        ? formatLocaleText(texts().calendarYear, { year: year() })
        : `${yearGridStart(year())} – ${yearGridStart(year()) + 11}`,
  );
  const days = createMemo(() => buildCalendarDayCells(year(), month()));
  let timeElement: HTMLInputElement | undefined;
  // 時刻の入力欄の value は今の値と違うときだけ書きます(打っている間に書き直さない)。
  createRenderEffect(
    () => props.snapshot.timeText,
    (text) => {
      if (timeElement && timeElement.value !== text) {
        timeElement.value = text;
      }
    },
  );
  return (
    <>
      {props.notice}
      <div class="ssg-dp-nav">
        <button
          type="button"
          tabindex={-1}
          class="ssg-dp-nav-btn"
          aria-label={texts().calendarPrevious}
          onClick={() => props.controller.navigate(-1)}
        >
          ‹
        </button>
        <button
          type="button"
          tabindex={-1}
          class="ssg-dp-nav-title"
          disabled={view() === 'years'}
          aria-label={texts().calendarChangeView}
          onClick={() => props.controller.drillUp()}
        >
          {title()}
        </button>
        <button
          type="button"
          tabindex={-1}
          class="ssg-dp-nav-btn"
          aria-label={texts().calendarNext}
          onClick={() => props.controller.navigate(1)}
        >
          ›
        </button>
      </div>
      <Show
        when={view() === 'days'}
        fallback={
          <div class="ssg-dp-grid">
            <Show
              when={view() === 'months'}
              fallback={
                <For each={buildYearGrid(year())}>
                  {(entry) => (
                    <button
                      type="button"
                      tabindex={-1}
                      class={['ssg-dp-cell', { 'ssg-dp-cell--selected': entry === year() }]}
                      onClick={() => props.controller.chooseYear(entry)}
                    >
                      {entry}
                    </button>
                  )}
                </For>
              }
            >
              <For each={texts().calendarMonths}>
                {(label, index) => (
                  <button
                    type="button"
                    tabindex={-1}
                    class={['ssg-dp-cell', { 'ssg-dp-cell--selected': index() === month() }]}
                    onClick={() => props.controller.chooseMonth(untrack(index))}
                  >
                    {label}
                  </button>
                )}
              </For>
            </Show>
          </div>
        }
      >
        <div class="ssg-dp-dow" aria-hidden="true">
          <For each={texts().calendarWeekdays}>
            {(label, index) => (
              <span class={{ 'ssg-dp-dow--sun': index() === 0, 'ssg-dp-dow--sat': index() === 6 }}>{label}</span>
            )}
          </For>
        </div>
        <div class="ssg-dp-days">
          {/* 変更(1.11.0 の実アプリの点検 ED5-03): 日のボタンは位置で使い回します(keyed={false})。月を動かすたび・打つたびに
              作り直した日の記録で 42 個のボタンを作り直し、開発時に UNSTABLE_LIST_IDENTITY が出ていた。 */}
          <For each={days()} keyed={false}>
            {(cell) => (
              <button
                type="button"
                tabindex={-1}
                class={[
                  'ssg-dp-day',
                  {
                    'ssg-dp-day--out': !cell().inCurrentMonth,
                    'ssg-dp-day--today': cell().key === todayKey,
                    'ssg-dp-day--selected': cell().key === props.snapshot.selectedDate,
                  },
                ]}
                aria-label={cell().key}
                aria-pressed={cell().key === props.snapshot.selectedDate ? 'true' : 'false'}
                onClick={() => props.controller.chooseDay(untrack(cell).key)}
              >
                {cell().day}
              </button>
            )}
          </For>
        </div>
      </Show>
      <Show when={props.timeInput}>
        <label class="ssg-date-editor-time">
          <span class="ssg-date-editor-time-label">{props.timeInputLabel}</span>
          <input
            ref={(element) => {
              timeElement = element;
            }}
            type="text"
            inputmode="numeric"
            autocomplete="off"
            spellcheck="false"
            class="ssg-date-editor-time-input"
            value={untrack(() => props.snapshot.timeText)}
            placeholder="--:--"
            onInput={(event) => props.controller.inputTime(event.currentTarget.value, event.isComposing)}
            onCompositionEnd={(event) => props.controller.inputTime(event.currentTarget.value, false)}
            onKeyDown={(event) => props.onTimeKeyDown?.(event)}
            onBlur={(event) => props.onTimeBlur?.(event)}
          />
        </label>
      </Show>
      <div class="ssg-dp-foot">
        <Show when={view() !== 'days'}>
          <button type="button" tabindex={-1} class="ssg-dp-foot-btn" onClick={() => props.controller.drillDown()}>
            {texts().calendarBack}
          </button>
        </Show>
        <button type="button" tabindex={-1} class="ssg-dp-foot-btn" onClick={() => props.controller.chooseToday()}>
          {texts().calendarToday}
        </button>
        <button
          type="button"
          tabindex={-1}
          class="ssg-dp-foot-btn ssg-dp-foot-btn--muted"
          onClick={() => props.controller.clear()}
        >
          {texts().clear}
        </button>
      </div>
    </>
  );
}

export default DateEditorCalendar;
