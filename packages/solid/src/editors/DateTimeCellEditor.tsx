// 追加(1.11.0 / 時刻・日時・カレンダーの日付のエディタ): time / datetime / date(`picker: 'calendar'`)のエディタです(dateTimeEditors の
//   機能)。React 版の editors/DateTimeCellEditor.tsx と同じ DOM と class。状態とキーの扱いは core controllers/dateTimeEditorController、
//   読み方は core logic/dateTimeEditor(React 版と共通)で、ここは入力欄とポップアップの描画とイベントの受け渡しだけです。
//   - コントローラのスナップショットは signal へ写して描きます。Solid 2.0 は signal への書き込みが次のマイクロタスクまで読めない
//     ので、イベントの中で続けて読む値はコントローラから直接読みます(検索できる選択エディタと同じ)。
//   - 入力欄の value は JSX の式では結ばず、今の値と違うときだけ書きます(IME の変換中に書き直さない)。
//   - ポップアップは select と同じポータル(.ssg-select-editor-popover)。カレンダーは描いた大きさを測って置くので、読み込んだら
//     見えない状態で描いてから測ります。時刻の一覧は select と同じ置き方(セルの幅以上・8 行まで)。
//   - タッチが主の端末(pointer: coarse)で、値から開いたときはブラウザの入力欄(React 版と同じ)。
//   - エディタが外れるときのブラウザの blur では確定も取り消しもしません(text エディタと同じ)。
import { For, Show, createEffect, createMemo, createRenderEffect, createSignal, createUniqueId, onCleanup, onSettled, untrack } from 'solid-js';
import { Portal } from '@solidjs/web';
import type {
  EditorCommitDirection,
  EditorCommitResult,
  EditorEnterMove,
} from '@ishibashi0112/spreadsheet-grid-core';
import { handleEditorKeyDown } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/editorKeys';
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
import {
  createDateTimeEditorController,
  type DateTimeEditorHandlers,
} from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/dateTimeEditorController';
import type { DEFAULT_DATE_TIME_EDITORS_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import type { GridColumnEditor, GridResolvedSlot } from '../model/gridTypes';
import { useFeatureLocaleText } from '../context/localeText';
import { useGridPortal } from '../context/portal';
import { outsideGraphApply } from '../primitives/effectApply';
import { createPortalTokens } from '../primitives/portalTokens';
import { createTopAlignedInput } from '../primitives/topAlignedInput';
import { px } from '../primitives/style';
import { toEditorKeyEvent } from '../primitives/eventKey';
import { dateEditorCalendarModule, createLazyModuleSignal } from '../view/lazyPopups';
import { CellEditorError } from './CellEditorErrorBubble';
import { DateCellEditor } from './DateCellEditor';

// 時刻の一覧の幅の下限(「00:00」と余白。React 版と同じ)。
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

type SessionProps = DateTimeCellEditorProps & { kind: DateTimeEditorKind; defaultTime: string };

export function DateTimeCellEditor(props: DateTimeCellEditorProps) {
  // セッションの間は変えません(開いたときに決める。React 版と同じ)。
  const kind = untrack(() => props.editor.type);
  const defaultTime = resolveDefaultTime(untrack(() => (props.editor.type === 'datetime' ? props.editor.defaultTime : undefined)));
  const typedText = untrack(() => resolveDateTimeTypedText(kind, props.initialValue, props.value, defaultTime));
  if (typedText === undefined && isCoarsePointer()) {
    if (kind === 'date') {
      return (
        <DateCellEditor
          ariaLabel={props.ariaLabel}
          enterMove={props.enterMove}
          initialValue={toDateInputValue(untrack(() => props.value))}
          onCommit={(value, direction) => props.onCommit(value, direction)}
          onCancel={() => props.onCancel()}
          onCommitToSelection={props.onCommitToSelection}
          onRegisterFlush={(flush) => props.onRegisterFlush?.(flush)}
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
function NativeDateTimeEditor(props: SessionProps) {
  const [input, setInput] = createSignal<HTMLInputElement>();
  const [error, setError] = createSignal<string | null>(null);
  createTopAlignedInput(input, () => props.alignTop ?? false, () => props.cellHeight ?? 0);
  const kind = untrack(() => props.kind);
  const startValue = untrack(() =>
    kind === 'time' ? toTimeValue(props.value) : toDateTimeValue(props.value, props.defaultTime),
  );
  const step = resolveTimeStep(untrack(() => (props.editor.type === 'date' ? undefined : props.editor.step)));
  // 変えていなければ今の値のまま(読めない値を空で書かない)。
  let edited = false;
  const resolveValue = (current: unknown) => (edited ? current : untrack(() => props.value));
  let disposed = false;
  onCleanup(() => {
    disposed = true;
  });
  props.onRegisterFlush?.(() => {
    untrack(() => {
      const element = input();
      if (element && edited) {
        props.onCommit(element.value);
      }
    });
  });
  onSettled(() => {
    untrack(input)?.focus();
  });
  return (
    <>
      <input
        ref={setInput}
        type={kind === 'time' ? 'time' : 'datetime-local'}
        step={step * 60}
        value={startValue}
        onInput={() => {
          edited = true;
          setError(null);
        }}
        onKeyDown={(event) =>
          handleEditorKeyDown(toEditorKeyEvent(event), {
            value: event.currentTarget.value,
            onCommit: (current: unknown, direction?: EditorCommitDirection) => props.onCommit(resolveValue(current), direction),
            onCancel: () => props.onCancel(),
            onRejected: setError,
            enterMove: props.enterMove,
            onCommitToSelection:
              props.onCommitToSelection === undefined
                ? undefined
                : (current: unknown) => props.onCommitToSelection?.(resolveValue(current)),
            blockHomeEnd: true,
          })
        }
        onBlur={(event) => {
          if (disposed) {
            return;
          }
          const result = props.onCommit(resolveValue(event.currentTarget.value));
          if (result && result.status === 'rejected') {
            props.onCancel();
          }
        }}
        aria-label={props.ariaLabel}
        aria-invalid={error() !== null ? 'true' : undefined}
        class={['ssg-cell-editor-input', { 'ssg-cell-editor-input--invalid': error() !== null }]}
        style={props.align ? { 'text-align': props.align } : undefined}
      />
      <CellEditorError message={error()} />
    </>
  );
}

type PopupPlacement = { left: number; top: number; width?: number | undefined; maxHeight?: number | undefined; hidden?: boolean | undefined };

const samePlacement = (a: PopupPlacement | null, b: PopupPlacement | null) =>
  a === b ||
  (a !== null &&
    b !== null &&
    a.left === b.left &&
    a.top === b.top &&
    a.width === b.width &&
    a.maxHeight === b.maxHeight &&
    a.hidden === b.hidden);

function TypedDateTimeEditor(props: SessionProps & { typedText: string | undefined }) {
  const texts = useFeatureLocaleText<typeof DEFAULT_DATE_TIME_EDITORS_LOCALE_TEXT>();
  const portal = useGridPortal();
  const kind = untrack(() => props.kind);
  const editor = untrack(() => props.editor);
  const typedText = untrack(() => props.typedText);
  const invalidMessage = () => (kind === 'date' ? texts().enterDate : kind === 'time' ? texts().enterTime : texts().enterDateTime);
  const [input, setInput] = createSignal<HTMLInputElement>();
  const [popover, setPopover] = createSignal<HTMLDivElement>();
  const [scroller, setScroller] = createSignal<HTMLDivElement>();
  createTopAlignedInput(input, () => props.alignTop ?? false, () => props.cellHeight ?? 0);
  const popupId = createUniqueId();
  // 確定 / 取り消し / 一括入力 / 知らせの文言は、呼んだときの props と文言を読みます(React 版はレイアウト effect で渡し直す)。
  const handlers: DateTimeEditorHandlers = {
    onCommit: (value, direction) => props.onCommit(value, direction),
    onCancel: () => props.onCancel(),
    get onCommitToSelection() {
      const toSelection = props.onCommitToSelection;
      return toSelection === undefined ? undefined : (value: unknown) => toSelection(value);
    },
    get invalidMessage() {
      return invalidMessage();
    },
    get invalidTimeMessage() {
      return texts().enterTime;
    },
  };
  // コントローラは 1 回だけ作ります。
  const controller = untrack(() =>
    createDateTimeEditorController({
      kind,
      value: props.value,
      initialText: typedText,
      defaultTime: props.defaultTime,
      step: editor.type === 'date' ? undefined : editor.step,
      list: editor.type === 'time' && editor.picker === 'list',
      invalidMessage: invalidMessage(),
      onCommit: handlers.onCommit,
      onCancel: handlers.onCancel,
    }),
  );
  controller.setHandlers(handlers);
  const [snapshot, setSnapshot] = createSignal(controller.getSnapshot(), { name: 'dateTimeEditorSnapshot' });
  onCleanup(controller.subscribe(() => setSnapshot(controller.getSnapshot())));
  props.onRegisterFlush?.(controller.flush);

  const hasCalendar = kind !== 'time';
  const hasList = editor.type === 'time' && editor.picker === 'list';
  const timeInput = editor.type === 'datetime' && editor.timeInput === true;
  const popupWanted = hasCalendar || hasList;
  // カレンダーの部品(遅れて読み込む。読み込むまではポップアップを出さない)。
  const calendarViews = createLazyModuleSignal(
    dateEditorCalendarModule,
    { needed: () => hasCalendar, prefetch: () => false },
    'dateEditorCalendar',
  );
  const popupReady = () => hasList || (hasCalendar && calendarViews() !== null);
  const rowHeight = resolveSelectOptionRowHeight();
  const listCount = controller.timeList.length;
  const viewportHeight = Math.min(listCount, 8) * rowHeight;
  const [placement, setPlacement] = createSignal<PopupPlacement | null>(null);
  const [scrollTop, setScrollTop] = createSignal(0);

  // 位置: 時刻の一覧は select と同じ、カレンダーは描いた大きさを測って置きます(どれも追従させない読み取り)。
  const measure = () => {
    const anchor = untrack(input);
    if (!anchor) {
      return;
    }
    const rect = anchor.getBoundingClientRect();
    let next: PopupPlacement;
    if (hasList) {
      next = withAnchorVisibility(
        anchor,
        computeSelectPopoverPlacement(rect, listCount, window.innerWidth, window.innerHeight, rowHeight, TIME_LIST_MIN_WIDTH),
      );
    } else {
      const element = untrack(popover);
      if (!element) {
        return;
      }
      next = withAnchorVisibility(
        anchor,
        placeDateTimePopup(rect, { width: element.offsetWidth, height: element.offsetHeight }, window.innerWidth, window.innerHeight),
      );
    }
    if (!samePlacement(untrack(placement), next)) {
      setPlacement(next);
    }
  };

  let disposed = false;
  onCleanup(() => {
    disposed = true;
  });
  // 描き終わった後にフォーカスし、文字を全部選びます(打ち始めの文字で開いたときは後ろへカーソル)。
  onSettled(() => {
    const element = untrack(input);
    if (element) {
      element.focus();
      if (typedText === undefined) {
        element.select();
      } else {
        element.setSelectionRange(element.value.length, element.value.length);
      }
    }
    if (!popupWanted) {
      return undefined;
    }
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  });
  // ポップアップを描いた後・中身が変わった後(表示の段・知らせ・月)・セルが動いたときに測り直します(React 版は毎回の
  //   レイアウト effect)。コントローラ(グラフの外の状態)と DOM を読んで書くので apply を outsideGraphApply で包みます。
  createEffect(
    () => [popover(), snapshot(), popupReady(), props.cellTop ?? 0, props.cellLeft ?? 0] as const,
    outsideGraphApply(([element, , ready]) => {
      if (popupWanted && ready && (hasList || element)) {
        measure();
      }
    }),
    { name: 'dateTimeEditorMeasure' },
  );

  // 時刻の一覧: 開いたときは見せる所を真ん中に、↑↓ で時刻が変わったらそれが見えるように。
  const opened = () => placement() !== null;
  let lastAnchor: number | null = null;
  createEffect(
    () => [scroller(), opened(), snapshot().listAnchor] as const,
    outsideGraphApply(([element, isOpened, anchor]) => {
      if (!hasList || !isOpened || !element) {
        return;
      }
      const first = lastAnchor === null;
      if (!first && lastAnchor === anchor) {
        return;
      }
      lastAnchor = anchor;
      const next = first
        ? centerTimeListRow(anchor, viewportHeight, rowHeight, listCount)
        : revealSelectListRow(anchor, element.scrollTop, viewportHeight, rowHeight);
      if (next !== element.scrollTop) {
        element.scrollTop = next;
      }
      setScrollTop(next);
    }),
    { name: 'dateTimeEditorRevealTime' },
  );

  // フォーカスがポップアップの中(日時の時刻の入力欄)へ移ったときは終えません。
  const focusInsideEditor = (next: EventTarget | null) =>
    next instanceof Node && (untrack(input)?.contains(next) === true || untrack(popover)?.contains(next) === true);
  const handleBlur = (event: FocusEvent) => {
    if (!disposed && !focusInsideEditor(event.relatedTarget)) {
      controller.blur();
    }
  };
  const handleKeyDown = (event: KeyboardEvent, target: 'date' | 'time') => {
    if (isImeComposingKeyEvent(event)) {
      return;
    }
    if (target === 'time') {
      controller.keyDownTime(toEditorKeyEvent(event), props.enterMove);
    } else {
      controller.keyDown(toEditorKeyEvent(event), props.enterMove);
    }
  };

  const notice = () => snapshot().notice;
  const noticeInPopup = () => {
    const current = placement();
    return notice() !== null && popupWanted && popupReady() && current !== null && current.hidden !== true;
  };
  const highlight = () => snapshot().listHighlight;
  const activeId = () => (hasList && opened() && highlight() >= 0 ? `${popupId}-${highlight()}` : undefined);
  const label = () => formatLocaleText(hasList ? texts().timeEditorList : texts().dateEditorCalendar, { column: props.columnTitle });
  // 描く分(見えている分と上下の余り)。
  const visible = createMemo(() => {
    const window_ = resolveSelectListWindow(scrollTop(), viewportHeight, rowHeight, listCount);
    return controller.timeList.slice(window_.start, window_.end).map((time, offset) => ({ time, index: window_.start + offset }));
  });
  const mount = () => (popupWanted && popupReady() ? portal.container() : null);
  const startText = untrack(() => snapshot().text);
  const noticeNode = () => (
    <Show when={notice() !== null}>
      <div class="ssg-date-editor-notice" role="alert">
        {notice()}
      </div>
    </Show>
  );

  const view = (
    <>
      <input
        ref={setInput}
        type="text"
        value={startText}
        inputmode={kind === 'time' ? 'numeric' : undefined}
        onInput={(event) => controller.input(event.currentTarget.value, event.isComposing)}
        onCompositionEnd={(event) => controller.input(event.currentTarget.value, false)}
        onKeyDown={(event) => handleKeyDown(event, 'date')}
        onBlur={handleBlur}
        role={popupWanted ? 'combobox' : undefined}
        aria-haspopup={hasCalendar ? 'dialog' : hasList ? 'listbox' : undefined}
        aria-expanded={popupWanted ? (opened() ? 'true' : 'false') : undefined}
        aria-controls={popupWanted && opened() ? popupId : undefined}
        aria-activedescendant={activeId()}
        aria-label={props.ariaLabel}
        aria-invalid={notice() !== null ? 'true' : undefined}
        autocomplete="off"
        spellcheck="false"
        class={[
          'ssg-cell-editor-input',
          'ssg-cell-editor-input--date-time',
          { 'ssg-cell-editor-input--invalid': notice() !== null },
        ]}
        style={props.align ? { 'text-align': props.align } : undefined}
      />
      <CellEditorError message={noticeInPopup() ? null : notice()} />
      <Show when={mount()}>
        {(container) => (
          <Portal mount={container()}>
            <div
              ref={setPopover}
              id={hasCalendar ? popupId : undefined}
              role={hasCalendar ? 'dialog' : undefined}
              aria-label={hasCalendar ? label() : undefined}
              class={[
                'ssg-select-editor-popover',
                'ssg-date-editor-popover',
                hasCalendar ? 'ssg-date-editor-popover--calendar' : 'ssg-date-editor-popover--times',
                props.themeClassName,
                props.popoverSlot?.className,
              ]}
              style={{
                ...props.popoverSlot?.style,
                left: px(placement()?.left ?? 0),
                top: px(placement()?.top ?? 0),
                width: placement()?.width !== undefined ? px(placement()?.width ?? 0) : undefined,
                'max-height': placement()?.maxHeight !== undefined ? px(placement()?.maxHeight ?? 0) : undefined,
                visibility: placement() === null || placement()?.hidden ? 'hidden' : undefined,
              }}
              // 時刻の入力欄はフォーカスを取る(打てる欄)。ほかはセルの入力欄のフォーカスのまま。
              onPointerDown={(event) => {
                if (!(event.target instanceof HTMLInputElement)) {
                  event.preventDefault();
                }
              }}
            >
              <Show
                when={hasCalendar ? calendarViews() : null}
                fallback={
                  <Show when={hasList}>
                    {noticeNode()}
                    <div
                      ref={setScroller}
                      role="listbox"
                      id={popupId}
                      aria-label={label()}
                      class="ssg-select-editor-scroller"
                      style={{ height: px(viewportHeight) }}
                      onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
                    >
                      <div class="ssg-select-editor-rows" role="presentation" style={{ height: px(listCount * rowHeight) }}>
                        <For each={visible()} keyed={false}>
                          {(item) => (
                            <div
                              id={`${popupId}-${item().index}`}
                              role="option"
                              aria-selected={item().index === highlight() ? 'true' : 'false'}
                              aria-setsize={listCount}
                              aria-posinset={item().index + 1}
                              class={[
                                'ssg-select-editor-option',
                                { 'ssg-select-editor-option--highlighted': item().index === highlight() },
                              ]}
                              style={{ top: px(item().index * rowHeight) }}
                              onClick={() => controller.chooseTime(untrack(item).index)}
                            >
                              {item().time}
                            </div>
                          )}
                        </For>
                      </div>
                    </div>
                  </Show>
                }
              >
                {(views) => {
                  // 読み込んだ部品は変わらない(1 回読めば同じもの)ので、追わずに読む。
                  const Calendar = untrack(views).DateEditorCalendar;
                  return (
                    <Calendar
                      controller={controller}
                      snapshot={snapshot()}
                      timeInput={timeInput}
                      timeInputLabel={texts().dateTimeEditorTime}
                      onTimeKeyDown={(event) => handleKeyDown(event, 'time')}
                      onTimeBlur={handleBlur}
                      notice={noticeNode()}
                    />
                  );
                }}
              </Show>
            </div>
          </Portal>
        )}
      </Show>
    </>
  );
  // 表で決まったトークン(--ssg-*)をポップアップへ写します(JSX を作った後に作る。select と同じ)。
  createPortalTokens(popover, () => props.themeClassName, placement);
  // 入力欄の値はコントローラの文字。今の値と違うときだけ書きます。
  createRenderEffect(
    () => [input(), snapshot().text] as const,
    ([element, text]) => {
      if (element && element.value !== text) {
        element.value = text;
      }
    },
    { name: 'dateTimeEditorInputText' },
  );
  // 追加(1.11.0 の実アプリの点検 ED1-03): 日時のカレンダーで日を選んだら、入力欄の時刻の部分を選びます(続けて打つと時刻を
  //   置き換える)。文字を先に入れてから選びます(上の書き込みと同じ回に走っても順に依らない)。
  const timeSelection = createMemo(() => snapshot().timeSelection);
  createRenderEffect(
    () => [input(), timeSelection()] as const,
    ([element, timeSelection]) => {
      if (!element || timeSelection === 0) {
        return;
      }
      const text = untrack(() => snapshot().text);
      if (element.value !== text) {
        element.value = text;
      }
      const range = resolveTimePartRange(text);
      if (range) {
        element.setSelectionRange(range[0], range[1]);
      }
    },
    { name: 'dateTimeEditorTimeSelection' },
  );
  return view;
}

export default DateTimeCellEditor;
