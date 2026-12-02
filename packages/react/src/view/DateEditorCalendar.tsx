// 追加(1.11.0 / カレンダーの日付・日時のエディタ): エディタの下に出すカレンダーの中身です(遅れて読み込む部品。lazyPopups の
//   dateEditorCalendarModule)。見た目は列フィルターの日付のカレンダー(FilterDateField)と同じ .ssg-dp-* で、文言も同じ calendar*。
//   状態と操作は core controllers/dateTimeEditorController(押したときはそこへ渡すだけ)。
//   - ボタンはフォーカスを取りません(tabIndex -1。ポップアップの pointerdown はエディタが止める = 入力欄のフォーカスのまま)。
//   - 日時の時刻の入力欄(timeInput)だけはフォーカスを取ります(打てる欄。Enter / Tab / Escape / ↑↓ はセルの入力欄と同じ)。
import type { FocusEvent, KeyboardEvent, ReactNode, Ref } from 'react';
import { cx } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cx';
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
import { usePopupLocaleText } from '../hooks/usePopupLocaleText';

export type DateEditorCalendarProps = {
  controller: DateTimeEditorController;
  snapshot: DateTimeEditorSnapshot;
  // 日時のカレンダーの下に時刻の入力欄を出すか(timeInput)。
  timeInput: boolean;
  timeInputLabel: string;
  timeInputRef?: Ref<HTMLInputElement> | undefined;
  onTimeKeyDown?: ((event: KeyboardEvent<HTMLInputElement>) => void) | undefined;
  onTimeBlur?: ((event: FocusEvent<HTMLInputElement>) => void) | undefined;
  // 知らせ(読めない文字・検査で拒まれた)。カレンダーの一番上に出す。
  notice: ReactNode;
};

export function DateEditorCalendar({
  controller,
  snapshot,
  timeInput,
  timeInputLabel,
  timeInputRef,
  onTimeKeyDown,
  onTimeBlur,
  notice,
}: DateEditorCalendarProps) {
  const texts = usePopupLocaleText();
  const { calendarYear: year, calendarMonth: month, calendarView: view, selectedDate } = snapshot;
  const todayKey = formatDateKey(new Date());
  const title =
    view === 'days'
      ? formatLocaleText(texts.calendarTitle, { year, month: month + 1 })
      : view === 'months'
        ? formatLocaleText(texts.calendarYear, { year })
        : `${yearGridStart(year)} – ${yearGridStart(year) + 11}`;
  return (
    <>
      {notice}
      <div className="ssg-dp-nav">
        <button
          type="button"
          tabIndex={-1}
          className="ssg-dp-nav-btn"
          aria-label={texts.calendarPrevious}
          onClick={() => controller.navigate(-1)}
        >
          ‹
        </button>
        <button
          type="button"
          tabIndex={-1}
          className="ssg-dp-nav-title"
          disabled={view === 'years'}
          aria-label={texts.calendarChangeView}
          onClick={() => controller.drillUp()}
        >
          {title}
        </button>
        <button
          type="button"
          tabIndex={-1}
          className="ssg-dp-nav-btn"
          aria-label={texts.calendarNext}
          onClick={() => controller.navigate(1)}
        >
          ›
        </button>
      </div>
      {view === 'days' ? (
        <>
          <div className="ssg-dp-dow" aria-hidden="true">
            {texts.calendarWeekdays.map((label, index) => (
              <span key={index} className={cx(index === 0 && 'ssg-dp-dow--sun', index === 6 && 'ssg-dp-dow--sat')}>
                {label}
              </span>
            ))}
          </div>
          <div className="ssg-dp-days">
            {buildCalendarDayCells(year, month).map((cell) => (
              <button
                key={cell.key}
                type="button"
                tabIndex={-1}
                className={cx(
                  'ssg-dp-day',
                  !cell.inCurrentMonth && 'ssg-dp-day--out',
                  cell.key === todayKey && 'ssg-dp-day--today',
                  cell.key === selectedDate && 'ssg-dp-day--selected',
                )}
                aria-label={cell.key}
                aria-pressed={cell.key === selectedDate}
                onClick={() => controller.chooseDay(cell.key)}
              >
                {cell.day}
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="ssg-dp-grid">
          {view === 'months'
            ? texts.calendarMonths.map((label, index) => (
                <button
                  key={index}
                  type="button"
                  tabIndex={-1}
                  className={cx('ssg-dp-cell', index === month && 'ssg-dp-cell--selected')}
                  onClick={() => controller.chooseMonth(index)}
                >
                  {label}
                </button>
              ))
            : buildYearGrid(year).map((entry) => (
                <button
                  key={entry}
                  type="button"
                  tabIndex={-1}
                  className={cx('ssg-dp-cell', entry === year && 'ssg-dp-cell--selected')}
                  onClick={() => controller.chooseYear(entry)}
                >
                  {entry}
                </button>
              ))}
        </div>
      )}
      {timeInput ? (
        <label className="ssg-date-editor-time">
          <span className="ssg-date-editor-time-label">{timeInputLabel}</span>
          <input
            ref={timeInputRef}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            spellCheck={false}
            className="ssg-date-editor-time-input"
            value={snapshot.timeText}
            placeholder="--:--"
            onChange={(event) =>
              controller.inputTime(event.target.value, (event.nativeEvent as InputEvent).isComposing === true)
            }
            onCompositionEnd={(event) => controller.inputTime(event.currentTarget.value, false)}
            onKeyDown={onTimeKeyDown}
            onBlur={onTimeBlur}
          />
        </label>
      ) : null}
      <div className="ssg-dp-foot">
        {view !== 'days' ? (
          <button type="button" tabIndex={-1} className="ssg-dp-foot-btn" onClick={() => controller.drillDown()}>
            {texts.calendarBack}
          </button>
        ) : null}
        <button type="button" tabIndex={-1} className="ssg-dp-foot-btn" onClick={() => controller.chooseToday()}>
          {texts.calendarToday}
        </button>
        <button
          type="button"
          tabIndex={-1}
          className="ssg-dp-foot-btn ssg-dp-foot-btn--muted"
          onClick={() => controller.clear()}
        >
          {texts.clear}
        </button>
      </div>
    </>
  );
}

export default DateEditorCalendar;
