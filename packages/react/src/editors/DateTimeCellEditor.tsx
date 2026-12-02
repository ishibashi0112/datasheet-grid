// 追加(1.11.0 / 時刻・日時・カレンダーの日付のエディタ): time / datetime / date(`picker: 'calendar'`)のエディタです(dateTimeEditors の
//   機能)。セルがそのまま文字の入力欄になり、date / datetime は下にカレンダー(遅れて読み込む部品 view/DateEditorCalendar)、
//   time の `picker: 'list'` は下に時刻の一覧が出ます。状態とキーの扱いは core controllers/dateTimeEditorController、読み方は
//   core logic/dateTimeEditor(React 版と Solid 版で共通)。ここは入力欄とポップアップの描画とイベントの受け渡しだけです。
//   - ポップアップは select と同じポータル(.ssg-select-editor-popover。テーマの修飾子とトークンを写す・popupContainer に従う・
//     グリッドのポップアップとして扱われる)。中の pointerdown はフォーカスを動かしません(日時の時刻の入力欄を除く)。
//   - 読み上げは WAI-ARIA の combobox(カレンダーは aria-haspopup="dialog"、時刻の一覧は listbox + aria-activedescendant)。
//   - タッチが主の端末(pointer: coarse)で、値から開いたとき(F2 / Enter / ダブルタップ)はブラウザの入力欄(date / time /
//     datetime-local)。文字から打ち始めたときは文字の入力欄のまま。
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import type {
  EditorCommitDirection,
  EditorCommitResult,
  EditorEnterMove,
  GridColumnEditor,
  GridResolvedSlot,
} from '../model/gridTypes';
import { CellEditorErrorBubble } from './CellEditorErrorBubble';
import { DateCellEditor } from './DateCellEditor';
import { createEditorKeyDownHandler } from './editorKeyBindings';
import { useTopAlignedInput } from './useTopAlignedInput';
import { usePopupContainer, usePortalTokens } from '../hooks/usePortalTokens';
import { useIsomorphicLayoutEffect } from '../hooks/useController';
import { useFeatureLocaleText } from '../hooks/useGridLocaleText';
import { dateEditorCalendarModule, useLazyModule } from '../view/lazyPopups';
import { cx } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cx';
import { formatLocaleText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeText';
import { isImeComposingKeyEvent } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/domGuards';
import { toDateInputValue } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/editorValues';
import { toDateTimeValue, toTimeValue } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/dateTimeValues';
import {
  centerTimeListRow,
  isCoarsePointer,
  placeDateTimePopup,
  resolveDateTimeTypedText,
  resolveDefaultTime,
  resolveTimePartRange,
  resolveTimeStep,
  type DateTimeEditorKind,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/dateTimeEditor';
import {
  resolveSelectListWindow,
  revealSelectListRow,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/selectSearch';
import {
  computeSelectPopoverPlacement,
  resolveSelectOptionRowHeight,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/selectEditorState';
import { withAnchorVisibility } from '@ishibashi0112/spreadsheet-grid-core/internal/utils/editorVisibleBounds';
import { createDateTimeEditorController } from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/dateTimeEditorController';
import type { DEFAULT_DATE_TIME_EDITORS_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';

// 時刻の一覧の幅の下限(「00:00」と余白)。
const TIME_LIST_MIN_WIDTH = 96;

type DateTimeEditorConfig = Extract<GridColumnEditor<unknown>, { type: 'date' | 'time' | 'datetime' }>;

export type DateTimeCellEditorProps = {
  ariaLabel?: string | undefined;
  editor: DateTimeEditorConfig;
  // カレンダー / 時刻の一覧の読み上げの名前に使う列の名前。
  columnTitle: string;
  // 編集を始めたときのセルの値と、グリッドが渡す初期値(印字キー / IME の確定で開いたときはその文字)。
  value: unknown;
  initialValue: string;
  onCommit: (value: unknown, direction?: EditorCommitDirection) => EditorCommitResult | void;
  onCancel: () => void;
  onCommitToSelection?: ((value: unknown) => EditorCommitResult | void) | undefined;
  onRegisterFlush?: ((flush: (() => void) | null) => void) | undefined;
  align?: 'left' | 'center' | 'right' | undefined;
  themeClassName?: string | undefined;
  popoverSlot?: GridResolvedSlot | undefined;
  enterMove?: EditorEnterMove | undefined;
  cellTop?: number | undefined;
  cellLeft?: number | undefined;
  cellHeight?: number | undefined;
  alignTop?: boolean | undefined;
};

const kindOf = (editor: DateTimeEditorConfig): DateTimeEditorKind => editor.type;

export function DateTimeCellEditor(props: DateTimeCellEditorProps) {
  const { editor, value, initialValue } = props;
  const kind = kindOf(editor);
  const defaultTime = resolveDefaultTime(editor.type === 'datetime' ? editor.defaultTime : undefined);
  // セッションの間は変えません(開いたときに決める)。
  const [typedText] = useState(() => resolveDateTimeTypedText(kind, initialValue, value, defaultTime));
  const [native] = useState(() => typedText === undefined && isCoarsePointer());
  if (native) {
    if (kind === 'date') {
      return (
        <DateCellEditor
          ariaLabel={props.ariaLabel}
          enterMove={props.enterMove}
          initialValue={toDateInputValue(value)}
          onCommit={props.onCommit}
          onCancel={props.onCancel}
          onCommitToSelection={props.onCommitToSelection}
          onRegisterFlush={props.onRegisterFlush}
          align={props.align}
          cellHeight={props.cellHeight}
          alignTop={props.alignTop}
        />
      );
    }
    return <NativeDateTimeEditor {...props} kind={kind} defaultTime={defaultTime} />;
  }
  return <TypedDateTimeEditor {...props} kind={kind} defaultTime={defaultTime} typedText={typedText} />;
}

// タッチの端末の時刻 / 日時: ブラウザの入力欄(<input type="time" / "datetime-local">)。
function NativeDateTimeEditor({
  kind,
  defaultTime,
  editor,
  ariaLabel,
  value,
  onCommit,
  onCancel,
  onCommitToSelection,
  onRegisterFlush,
  align,
  enterMove,
  cellHeight = 0,
  alignTop = false,
}: DateTimeCellEditorProps & { kind: DateTimeEditorKind; defaultTime: string }) {
  const [draft, setDraft] = useState(() => (kind === 'time' ? toTimeValue(value) : toDateTimeValue(value, defaultTime)));
  const [edited, setEdited] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  useTopAlignedInput(inputRef, alignTop, cellHeight);
  const step = resolveTimeStep(editor.type === 'date' ? undefined : editor.step);
  // 変えていなければ今の値のまま(読めない値を空で書かない)。
  const resolveValue = (current: unknown) => (edited ? current : value);
  useIsomorphicLayoutEffect(() => {
    onRegisterFlush?.(() => {
      if (edited) {
        onCommit(draft);
      }
    });
  });
  const inputRefCallback = useCallback((input: HTMLInputElement | null) => {
    inputRef.current = input;
    input?.focus();
  }, []);
  return (
    <>
      <input
        ref={inputRefCallback}
        type={kind === 'time' ? 'time' : 'datetime-local'}
        step={step * 60}
        value={draft}
        onChange={(event) => {
          setDraft(event.target.value);
          setEdited(true);
          setErrorMessage(null);
        }}
        onKeyDown={createEditorKeyDownHandler({
          value: draft,
          onCommit: (current, direction) => onCommit(resolveValue(current), direction),
          onCancel,
          onRejected: setErrorMessage,
          enterMove,
          onCommitToSelection:
            onCommitToSelection === undefined ? undefined : (current) => onCommitToSelection(resolveValue(current)),
          blockHomeEnd: true,
        })}
        onBlur={() => {
          const result = onCommit(resolveValue(draft));
          if (result && result.status === 'rejected') {
            onCancel();
          }
        }}
        aria-label={ariaLabel}
        aria-invalid={errorMessage !== null || undefined}
        className={cx('ssg-cell-editor-input', errorMessage !== null && 'ssg-cell-editor-input--invalid')}
        style={align ? { textAlign: align } : undefined}
      />
      {errorMessage !== null ? <CellEditorErrorBubble message={errorMessage} /> : null}
    </>
  );
}

type PopupPlacement = { left: number; top: number; width?: number | undefined; maxHeight?: number | undefined; hidden?: boolean | undefined };

function TypedDateTimeEditor({
  kind,
  defaultTime,
  typedText,
  editor,
  ariaLabel,
  columnTitle,
  value,
  onCommit,
  onCancel,
  onCommitToSelection,
  onRegisterFlush,
  align,
  themeClassName,
  popoverSlot,
  enterMove,
  cellTop = 0,
  cellLeft = 0,
  cellHeight = 0,
  alignTop = false,
}: DateTimeCellEditorProps & { kind: DateTimeEditorKind; defaultTime: string; typedText: string | undefined }) {
  const texts = useFeatureLocaleText<typeof DEFAULT_DATE_TIME_EDITORS_LOCALE_TEXT>();
  const invalidMessage = kind === 'date' ? texts.enterDate : kind === 'time' ? texts.enterTime : texts.enterDateTime;
  const invalidTimeMessage = texts.enterTime;
  const inputRef = useRef<HTMLInputElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  useTopAlignedInput(inputRef, alignTop, cellHeight);
  const popupId = useId();
  const [controller] = useState(() =>
    createDateTimeEditorController({
      kind,
      value,
      initialText: typedText,
      defaultTime,
      step: editor.type === 'date' ? undefined : editor.step,
      list: editor.type === 'time' && editor.picker === 'list',
      invalidMessage,
      invalidTimeMessage,
      onCommit,
      onCancel,
      onCommitToSelection,
    }),
  );
  useIsomorphicLayoutEffect(() => {
    controller.setHandlers({ onCommit, onCancel, onCommitToSelection, invalidMessage, invalidTimeMessage });
  });
  const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot);
  // 追加(1.11.0 の実アプリの点検 ED1-03): 日時のカレンダーで日を選んだら、入力欄の時刻の部分を選びます(続けて打つと時刻を
  //   置き換える)。
  const timeSelection = snapshot.timeSelection;
  useIsomorphicLayoutEffect(() => {
    const element = inputRef.current;
    const range = timeSelection === 0 || !element ? null : resolveTimePartRange(element.value);
    if (element && range) {
      element.setSelectionRange(range[0], range[1]);
    }
  }, [timeSelection]);
  useIsomorphicLayoutEffect(() => {
    onRegisterFlush?.(controller.flush);
  }, [onRegisterFlush, controller]);

  const hasCalendar = kind !== 'time';
  const hasList = editor.type === 'time' && editor.picker === 'list';
  const timeInput = editor.type === 'datetime' && editor.timeInput === true;
  const popupWanted = hasCalendar || hasList;
  // カレンダーの部品(遅れて読み込む。読み込むまではポップアップを出さない)。
  const calendarViews = useLazyModule(dateEditorCalendarModule, { needed: hasCalendar, prefetch: false });
  const popupReady = hasList || (hasCalendar && calendarViews !== null);
  const [rowHeight] = useState(resolveSelectOptionRowHeight);
  const listCount = controller.timeList.length;
  const viewportHeight = Math.min(listCount, 8) * rowHeight;
  const [placement, setPlacement] = useState<PopupPlacement | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  usePortalTokens(popoverRef, placement !== null, themeClassName, { layout: placement });
  const popupContainer = usePopupContainer(popupWanted && popupReady);

  // 位置: 時刻の一覧は select と同じ(セルの幅以上・8 行まで)、カレンダーは描いた大きさを測って置きます。開いたとき・中身の
  //   大きさが変わったとき(表示の段・知らせ)・セルが動いたとき・ウィンドウの大きさとスクロールで測り直します。
  const measure = useCallback((): PopupPlacement | null => {
    const anchor = inputRef.current;
    if (!anchor) {
      return null;
    }
    const rect = anchor.getBoundingClientRect();
    if (hasList) {
      return withAnchorVisibility(
        anchor,
        computeSelectPopoverPlacement(rect, listCount, window.innerWidth, window.innerHeight, rowHeight, TIME_LIST_MIN_WIDTH),
      );
    }
    const popover = popoverRef.current;
    if (!popover) {
      return null;
    }
    return withAnchorVisibility(
      anchor,
      placeDateTimePopup(
        rect,
        { width: popover.offsetWidth, height: popover.offsetHeight },
        window.innerWidth,
        window.innerHeight,
      ),
    );
  }, [hasList, listCount, rowHeight]);
  const samePlacement = (a: PopupPlacement | null, b: PopupPlacement | null) =>
    a === b ||
    (a !== null &&
      b !== null &&
      a.left === b.left &&
      a.top === b.top &&
      a.width === b.width &&
      a.maxHeight === b.maxHeight &&
      a.hidden === b.hidden);
  useIsomorphicLayoutEffect(() => {
    if (!popupWanted || !popupReady) {
      return;
    }
    const next = measure();
    if (next !== null && !samePlacement(next, placement)) {
      setPlacement(next);
    }
  });
  useEffect(() => {
    if (!popupWanted) {
      return undefined;
    }
    const update = () => {
      const next = measure();
      if (next !== null) {
        setPlacement((current) => (samePlacement(current, next) ? current : next));
      }
    };
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [popupWanted, measure, cellTop, cellLeft]);

  // 時刻の一覧: 開いたときは見せる所を真ん中に、↑↓ で時刻が変わったらそれが見えるように。
  const opened = placement !== null;
  const listAnchor = snapshot.listAnchor;
  const lastAnchor = useRef<number | null>(null);
  useIsomorphicLayoutEffect(() => {
    const scroller = scrollerRef.current;
    if (!hasList || !opened || !scroller) {
      return;
    }
    const first = lastAnchor.current === null;
    if (!first && lastAnchor.current === listAnchor) {
      return;
    }
    lastAnchor.current = listAnchor;
    const next = first
      ? centerTimeListRow(listAnchor, viewportHeight, rowHeight, listCount)
      : revealSelectListRow(listAnchor, scroller.scrollTop, viewportHeight, rowHeight);
    if (next !== scroller.scrollTop) {
      scroller.scrollTop = next;
    }
    setScrollTop(next);
  }, [hasList, opened, listAnchor, viewportHeight, rowHeight, listCount]);

  const anchorRefCallback = useCallback(
    (element: HTMLInputElement | null) => {
      inputRef.current = element;
      if (element) {
        element.focus();
        if (typedText === undefined) {
          element.select();
        } else {
          element.setSelectionRange(element.value.length, element.value.length);
        }
      }
    },
    [typedText],
  );

  // フォーカスがポップアップの中(日時の時刻の入力欄)へ移ったときは終えません。
  const focusInsideEditor = (next: EventTarget | null) =>
    next instanceof Node && (inputRef.current?.contains(next) === true || popoverRef.current?.contains(next) === true);
  const handleBlur = (event: { relatedTarget: EventTarget | null }) => {
    if (!focusInsideEditor(event.relatedTarget)) {
      controller.blur();
    }
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>, target: 'date' | 'time') => {
    if (isImeComposingKeyEvent(event.nativeEvent)) {
      return;
    }
    if (target === 'time') {
      controller.keyDownTime(event, enterMove);
    } else {
      controller.keyDown(event, enterMove);
    }
  };

  const notice = snapshot.notice;
  const noticeInPopup = notice !== null && popupWanted && popupReady && placement !== null && !placement.hidden;
  const window_ = resolveSelectListWindow(scrollTop, viewportHeight, rowHeight, listCount);
  const highlight = snapshot.listHighlight;
  const activeId = hasList && opened && highlight >= 0 ? `${popupId}-${highlight}` : undefined;
  const label = formatLocaleText(hasList ? texts.timeEditorList : texts.dateEditorCalendar, { column: columnTitle });
  const noticeNode =
    notice !== null ? (
      <div className="ssg-date-editor-notice" role="alert">
        {notice}
      </div>
    ) : null;

  let popupBody = null;
  if (hasCalendar && calendarViews !== null) {
    const Calendar = calendarViews.DateEditorCalendar;
    popupBody = (
      <Calendar
        controller={controller}
        snapshot={snapshot}
        timeInput={timeInput}
        timeInputLabel={texts.dateTimeEditorTime}
        onTimeKeyDown={(event) => handleKeyDown(event, 'time')}
        onTimeBlur={handleBlur}
        notice={noticeNode}
      />
    );
  } else if (hasList) {
    const visible = controller.timeList.slice(window_.start, window_.end);
    popupBody = (
      <>
        {noticeNode}
        <div
          ref={scrollerRef}
          role="listbox"
          id={popupId}
          aria-label={label}
          className="ssg-select-editor-scroller"
          style={{ height: viewportHeight }}
          onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
        >
          <div className="ssg-select-editor-rows" role="presentation" style={{ height: listCount * rowHeight }}>
            {visible.map((time, offset) => {
              const index = window_.start + offset;
              return (
                <div
                  key={time}
                  id={`${popupId}-${index}`}
                  role="option"
                  aria-selected={index === highlight}
                  aria-setsize={listCount}
                  aria-posinset={index + 1}
                  className={cx('ssg-select-editor-option', index === highlight && 'ssg-select-editor-option--highlighted')}
                  style={{ top: index * rowHeight }}
                  onClick={() => controller.chooseTime(index)}
                >
                  {time}
                </div>
              );
            })}
          </div>
        </div>
      </>
    );
  }
  return (
    <>
      <input
        ref={anchorRefCallback}
        type="text"
        value={snapshot.text}
        inputMode={kind === 'time' ? 'numeric' : undefined}
        onChange={(event) => controller.input(event.target.value, (event.nativeEvent as InputEvent).isComposing === true)}
        onCompositionEnd={(event) => controller.input(event.currentTarget.value, false)}
        onKeyDown={(event) => handleKeyDown(event, 'date')}
        onBlur={handleBlur}
        role={popupWanted ? 'combobox' : undefined}
        aria-haspopup={hasCalendar ? 'dialog' : hasList ? 'listbox' : undefined}
        aria-expanded={popupWanted ? opened : undefined}
        aria-controls={popupWanted && opened ? popupId : undefined}
        aria-activedescendant={activeId}
        aria-label={ariaLabel}
        aria-invalid={notice !== null || undefined}
        autoComplete="off"
        spellCheck={false}
        className={cx(
          'ssg-cell-editor-input ssg-cell-editor-input--date-time',
          notice !== null && 'ssg-cell-editor-input--invalid',
        )}
        style={align ? { textAlign: align } : undefined}
      />
      {notice !== null && !noticeInPopup ? <CellEditorErrorBubble message={notice} /> : null}
      {popupWanted && popupReady && popupContainer
        ? createPortal(
            <div
              ref={popoverRef}
              id={hasCalendar ? popupId : undefined}
              role={hasCalendar ? 'dialog' : undefined}
              aria-label={hasCalendar ? label : undefined}
              className={cx(
                'ssg-select-editor-popover ssg-date-editor-popover',
                hasCalendar ? 'ssg-date-editor-popover--calendar' : 'ssg-date-editor-popover--times',
                themeClassName,
                popoverSlot?.className,
              )}
              style={{
                ...popoverSlot?.style,
                left: placement?.left ?? 0,
                top: placement?.top ?? 0,
                width: placement?.width,
                maxHeight: placement?.maxHeight,
                visibility: placement === null || placement.hidden ? 'hidden' : undefined,
              }}
              onPointerDown={(event) => {
                // 時刻の入力欄はフォーカスを取る(打てる欄)。ほかはセルの入力欄のフォーカスのまま。
                if (!(event.target instanceof HTMLInputElement)) {
                  event.preventDefault();
                }
              }}
            >
              {popupBody}
            </div>,
            popupContainer,
          )
        : null}
    </>
  );
}

export default DateTimeCellEditor;
