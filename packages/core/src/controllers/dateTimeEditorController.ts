// 追加(1.11.0 / 時刻・日時・カレンダーの日付のエディタ): time / datetime / date(`picker: 'calendar'`)のエディタの状態とキーの扱いです
//   (DOM / フレームワーク非依存。React 版と Solid 版の DateTimeCellEditor が入力欄とカレンダー・時刻の一覧を描き、イベントをここへ
//   渡す)。読み方は logic/dateTimeEditor。
//   - 入力欄の文字(text)・読めない文字や検査の知らせ(notice)・カレンダーの表示(年 / 月 / 日・月・年の段)・読めた日付と時刻・
//     日時の時刻の入力欄の文字(timeText)を 1 つのスナップショットで持ち、変わるたびに知らせます(React は useSyncExternalStore、
//     Solid は signal へ写す)。
//   - Enter は editorEnterMove の向き、Tab は左右へ確定して動き、Escape は取り消し、Ctrl / ⌘ + Enter は一括入力。読めない文字は
//     知らせを出して編集を続けます(フォーカスが外れたときは取り消し)。打っていなければ今の値のまま(書かない)。
//   - ↑ = 後(翌日 / step 分後)、↓ = 前(ブラウザの数値の入力欄の上下と同じ)。時刻の一覧を出す列(`list`)は一覧の向きに合わせて
//     ↓ = 一覧の下 = 後、↑ = 前。時刻は step の刻みへそろえます。空(読めない文字)なら今日 / 今の時刻(刻みへ切り下げ)から。
//     日時の入力欄の ↑ / ↓ は日付、時刻の入力欄(timeInput)の ↑ / ↓ は時刻。PageUp / PageDown / Home / End は入力欄の中の操作
//     (グリッドをスクロールしない)。
//   - カレンダーの日を押すと、date は確定、datetime は日付だけ入れて編集を続けます(時刻は今のまま。無ければ defaultTime)。
//   - 時刻の一覧(time の `picker: 'list'`)の時刻を押すと確定します。
import type { EditorCommitDirection, EditorCommitResult, EditorEnterMove } from '../model/gridTypes.unbound';
import { isCommitToSelectionKey, isEditorScrollKey, resolveEnterDirection } from '../logic/editorKeys';
import { formatDateKey } from '../logic/filtering';
import {
  buildTimeList,
  findTimeListIndex,
  floorTimeToStep,
  formatDateTimeEditorStartText,
  formatDateTimeEditorText,
  readTypedDateTimeValue,
  readTypedTime,
  resolveDefaultTime,
  resolveTimeListAnchor,
  resolveTimeStep,
  shiftDateKey,
  shiftTimeStep,
  shiftTimeValue,
  type DateTimeEditorKind,
} from '../logic/dateTimeEditor';
import { toDateTimeValue } from '../logic/dateTimeValues';
import { createValueStore } from '../logic/valueStore';

export type DateTimeCalendarView = 'days' | 'months' | 'years';

export type DateTimeEditorSnapshot = {
  text: string;
  // 読めない文字を確定しようとした・検査で拒まれたときの知らせ(打ち直すと消える)。
  notice: string | null;
  // カレンダーの表示(month は 0 始まり)。
  calendarYear: number;
  calendarMonth: number;
  calendarView: DateTimeCalendarView;
  // 入力欄の文字から読めた日付('YYYY-MM-DD')と時刻('HH:mm')。読めなければ null。
  selectedDate: string | null;
  selectedTime: string | null;
  // 日時の時刻の入力欄(timeInput)の文字。
  timeText: string;
  // 時刻の一覧で見せる所(読めた時刻を含む刻み。無ければ今の時刻)と、読めた時刻が刻みの上にあればその位置(無ければ -1)。
  listAnchor: number;
  listHighlight: number;
  // 追加(1.11.0 の実アプリの点検 ED1-03): 日時のカレンダーで日を選ぶたびに 1 増やします。エディタはセルの入力欄の時刻の
  //   部分を選びます(続けて打った時刻が後ろへつながらず、時刻を置き換える)。
  timeSelection: number;
};

export type DateTimeEditorInit = {
  kind: DateTimeEditorKind;
  // 編集を始めたときのセルの値。
  value: unknown;
  // 印字キー / IME の確定で開いたときの文字(F2 / Enter / ダブルクリックでは undefined)。
  initialText?: string | undefined;
  defaultTime?: string | undefined;
  step?: number | undefined;
  // 時刻の一覧(time の `picker: 'list'`)を出すか。出すときの ↑ / ↓ は一覧の向き(↓ = 一覧の下 = 後)。
  list?: boolean | undefined;
  // 読めない文字を確定しようとしたときの知らせ(localeText の enterDate / enterTime / enterDateTime)。
  invalidMessage: string;
  // 追加(1.11.0 の実アプリの点検 ED1-04): 日時の時刻の入力欄(timeInput)に読めない時刻があるときの知らせ(enterTime。
  //   無ければ invalidMessage)。
  invalidTimeMessage?: string | undefined;
  onCommit: (value: unknown, direction?: EditorCommitDirection) => EditorCommitResult | void;
  onCancel: () => void;
  // Ctrl / ⌘ + Enter の一括入力(未指定は Enter と同じ)。
  onCommitToSelection?: ((value: unknown) => EditorCommitResult | void) | undefined;
  // 今の日時(テスト用。既定は new Date())。
  now?: (() => Date) | undefined;
};

export type DateTimeEditorHandlers = Pick<
  DateTimeEditorInit,
  'onCommit' | 'onCancel' | 'onCommitToSelection' | 'invalidMessage' | 'invalidTimeMessage'
>;

export type DateTimeEditorKeyEventLike = {
  key: string;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  preventDefault: () => void;
};

export type DateTimeEditorController = {
  getSnapshot: () => DateTimeEditorSnapshot;
  subscribe: (listener: () => void) => () => void;
  // 時刻の一覧の時刻(00:00 から step 分ごと)。
  timeList: readonly string[];
  step: number;
  // 入力欄の文字が変わった(composing = IME の変換中。変換中はカレンダーを動かさない)。
  input: (text: string, composing: boolean) => void;
  // 割り当てたキーなら true(preventDefault 済み)。IME の変換中のキーは呼ぶ側が除きます。
  keyDown: (event: DateTimeEditorKeyEventLike, enterMove: EditorEnterMove | undefined) => boolean;
  // 日時の時刻の入力欄(timeInput)。
  inputTime: (text: string, composing: boolean) => void;
  keyDownTime: (event: DateTimeEditorKeyEventLike, enterMove: EditorEnterMove | undefined) => boolean;
  // カレンダー。
  chooseDay: (key: string) => void;
  chooseToday: () => void;
  clear: () => void;
  navigate: (direction: 1 | -1) => void;
  drillUp: () => void;
  drillDown: () => void;
  chooseMonth: (month: number) => void;
  chooseYear: (year: number) => void;
  // 時刻の一覧の時刻を押した(方向なしの確定)。
  chooseTime: (index: number) => void;
  // フォーカスがエディタ(入力欄・カレンダー・時刻の入力欄)の外へ移った。読める文字は確定、読めない文字・検査で拒まれたら取り消し。
  blur: () => void;
  // 打ちかけを確定する(編集していた行が表から外れたとき。読めない文字は書かない)。
  flush: () => void;
  setHandlers: (handlers: DateTimeEditorHandlers) => void;
};

export const createDateTimeEditorController = (init: DateTimeEditorInit): DateTimeEditorController => {
  const { kind } = init;
  const now = init.now ?? (() => new Date());
  const step = resolveTimeStep(init.step);
  const defaultTime = resolveDefaultTime(init.defaultTime);
  const timeList = kind === 'time' ? buildTimeList(step) : [];
  const listOrder = kind === 'time' && init.list === true;
  let handlers: DateTimeEditorHandlers = {
    onCommit: init.onCommit,
    onCancel: init.onCancel,
    onCommitToSelection: init.onCommitToSelection,
    invalidMessage: init.invalidMessage,
    invalidTimeMessage: init.invalidTimeMessage,
  };
  // 打ったか(打っていなければ、確定は今の値のまま = 書かない)。
  let edited = init.initialText !== undefined;
  // 時刻だけを打ったときに使う日付(今のセルの日付)。
  const currentDateTime = kind === 'datetime' ? toDateTimeValue(init.value, defaultTime) : '';
  const currentDate = currentDateTime === '' ? null : currentDateTime.slice(0, 10);
  const currentTime = currentDateTime === '' ? null : currentDateTime.slice(11);

  const read = (text: string): string | null =>
    readTypedDateTimeValue(kind, text, { defaultTime, today: now(), currentDate });

  type Parts = { date: string | null; time: string | null };
  const split = (value: string | null): Parts => {
    if (value === null || value === '') {
      return { date: null, time: null };
    }
    if (kind === 'date') {
      return { date: value, time: null };
    }
    if (kind === 'time') {
      return { date: null, time: value };
    }
    return { date: value.slice(0, 10), time: value.slice(11) };
  };

  const listPositions = (time: string | null) => ({
    listAnchor: kind === 'time' ? resolveTimeListAnchor(time ?? floorTimeToStep(now(), step), step) : -1,
    listHighlight: kind === 'time' ? findTimeListIndex(time, step) : -1,
  });

  const startText = init.initialText ?? formatDateTimeEditorStartText(kind, init.value, defaultTime);
  const startParts = split(read(startText));
  const seed = startParts.date ?? currentDate ?? formatDateKey(now());
  const store = createValueStore<DateTimeEditorSnapshot>({
    text: startText,
    notice: null,
    calendarYear: Number(seed.slice(0, 4)),
    calendarMonth: Number(seed.slice(5, 7)) - 1,
    calendarView: 'days',
    selectedDate: startParts.date,
    selectedTime: startParts.time,
    timeText: startParts.time ?? currentTime ?? '',
    ...listPositions(startParts.time),
    timeSelection: 0,
  });
  const patch = (next: Partial<DateTimeEditorSnapshot>) => {
    store.setSnapshot({ ...store.getSnapshot(), ...next });
  };

  // 入力欄の文字を変えて、読めた日付と時刻・カレンダーの月・時刻の入力欄を合わせます。
  const applyText = (text: string, options: { keepTimeText?: boolean; followCalendar?: boolean } = {}) => {
    const parts = split(read(text));
    const next: Partial<DateTimeEditorSnapshot> = {
      text,
      notice: null,
      selectedDate: parts.date,
      selectedTime: parts.time,
      ...listPositions(parts.time),
    };
    if (parts.date !== null && options.followCalendar !== false) {
      next.calendarYear = Number(parts.date.slice(0, 4));
      next.calendarMonth = Number(parts.date.slice(5, 7)) - 1;
      next.calendarView = 'days';
    }
    if (kind === 'datetime' && parts.time !== null && options.keepTimeText !== true) {
      next.timeText = parts.time;
    }
    patch(next);
  };

  const setValue = (value: string) => {
    edited = true;
    applyText(formatDateTimeEditorText(kind, value));
  };

  // 確定する値('' = 値を消す)。読めなければ null。
  // 変更(1.11.0 の見直し EA-2): 日時の時刻の入力欄に読めない時刻(「25:00」「93」)が残っていたら読めない値です(今までは
  //   前に読めた時刻のまま、知らせを出さずに確定していた)。空の時刻の入力欄は入力欄の時刻のまま。
  const resolveCommitValue = (): string | null => {
    const { text, timeText } = store.getSnapshot();
    if (kind === 'datetime' && readTypedTime(timeText) === null) {
      return null;
    }
    return read(text);
  };

  const showRejected = (result: EditorCommitResult | void) => {
    if (result && result.status === 'rejected') {
      patch({ notice: result.message });
    }
    return result;
  };

  const commit = (direction: EditorCommitDirection | undefined, toSelection = false) => {
    if (!edited) {
      showRejected(
        toSelection && handlers.onCommitToSelection
          ? handlers.onCommitToSelection(init.value)
          : handlers.onCommit(init.value, direction),
      );
      return;
    }
    const value = resolveCommitValue();
    if (value === null) {
      const timeInvalid = kind === 'datetime' && readTypedTime(store.getSnapshot().timeText) === null;
      patch({ notice: (timeInvalid ? handlers.invalidTimeMessage : undefined) ?? handlers.invalidMessage });
      return;
    }
    showRejected(
      toSelection && handlers.onCommitToSelection
        ? handlers.onCommitToSelection(value)
        : handlers.onCommit(value, direction),
    );
  };

  const todayKey = () => formatDateKey(now());

  // ↑ / ↓(direction 1 = 後)。target は動かすもの(日時の入力欄は日付、時刻の入力欄は時刻)。
  const shift = (direction: 1 | -1, target: 'date' | 'time') => {
    const { selectedDate, selectedTime } = store.getSnapshot();
    if (kind === 'date') {
      setValue(selectedDate === null ? todayKey() : shiftDateKey(selectedDate, direction));
      return;
    }
    if (kind === 'time') {
      setValue(selectedTime === null ? floorTimeToStep(now(), step) : shiftTimeValue(selectedTime, direction, step));
      return;
    }
    if (target === 'date') {
      const date = selectedDate === null ? todayKey() : shiftDateKey(selectedDate, direction);
      setValue(`${date}T${selectedTime ?? currentTime ?? defaultTime}`);
      return;
    }
    // 変更(1.11.0 の見直し EA-5): 時刻が 0 時をまたいだら日付も動かします(23:45 の ↑ は翌日の 00:00)。
    const date = selectedDate ?? currentDate ?? todayKey();
    if (selectedTime === null) {
      setValue(`${date}T${floorTimeToStep(now(), step)}`);
      return;
    }
    const shifted = shiftTimeStep(selectedTime, direction, step);
    setValue(`${shifted.dayShift === 0 ? date : shiftDateKey(date, shifted.dayShift)}T${shifted.time}`);
  };

  const handleKey = (
    event: DateTimeEditorKeyEventLike,
    enterMove: EditorEnterMove | undefined,
    target: 'date' | 'time',
  ): boolean => {
    const { key } = event;
    if (handlers.onCommitToSelection !== undefined && isCommitToSelectionKey(event)) {
      event.preventDefault();
      commit(undefined, true);
      return true;
    }
    if (key === 'Enter') {
      event.preventDefault();
      commit(resolveEnterDirection(enterMove));
      return true;
    }
    if (key === 'Tab') {
      event.preventDefault();
      commit(event.shiftKey ? 'left' : 'right');
      return true;
    }
    if (key === 'Escape') {
      event.preventDefault();
      handlers.onCancel();
      return true;
    }
    if ((key === 'ArrowUp' || key === 'ArrowDown') && !event.altKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      const later = key === (listOrder ? 'ArrowDown' : 'ArrowUp');
      shift(later ? 1 : -1, target);
      return true;
    }
    if (isEditorScrollKey(key, false)) {
      event.preventDefault();
      return true;
    }
    return false;
  };

  // 日時のカレンダーで日付だけ入れる(時刻は今のまま。無ければ今のセルの時刻、それも無ければ defaultTime)。
  const putDate = (key: string) => {
    if (kind === 'date') {
      edited = true;
      showRejected(handlers.onCommit(key));
      return;
    }
    const { selectedTime, timeText } = store.getSnapshot();
    const typedTime = readTypedTime(timeText);
    setValue(`${key}T${selectedTime ?? (typedTime || null) ?? currentTime ?? defaultTime}`);
    patch({ timeSelection: store.getSnapshot().timeSelection + 1 });
  };

  return {
    getSnapshot: store.getSnapshot,
    subscribe: store.subscribe,
    timeList,
    step,
    input: (text, composing) => {
      edited = true;
      if (composing) {
        patch({ text, notice: null });
        return;
      }
      applyText(text);
    },
    keyDown: (event, enterMove) => handleKey(event, enterMove, 'date'),
    inputTime: (text, composing) => {
      edited = true;
      patch({ timeText: text, notice: null });
      if (composing) {
        return;
      }
      const time = readTypedTime(text);
      if (time) {
        const { selectedDate } = store.getSnapshot();
        applyText(formatDateTimeEditorText(kind, `${selectedDate ?? currentDate ?? todayKey()}T${time}`), {
          keepTimeText: true,
        });
      }
    },
    keyDownTime: (event, enterMove) => handleKey(event, enterMove, 'time'),
    chooseDay: putDate,
    chooseToday: () => putDate(todayKey()),
    clear: () => {
      edited = true;
      showRejected(handlers.onCommit(''));
    },
    navigate: (direction) => {
      const { calendarYear, calendarMonth, calendarView } = store.getSnapshot();
      if (calendarView === 'days') {
        const next = new Date(calendarYear, calendarMonth + direction, 1);
        patch({ calendarYear: next.getFullYear(), calendarMonth: next.getMonth() });
        return;
      }
      patch({ calendarYear: calendarYear + direction * (calendarView === 'months' ? 1 : 12) });
    },
    drillUp: () => {
      const { calendarView } = store.getSnapshot();
      patch({ calendarView: calendarView === 'days' ? 'months' : 'years' });
    },
    drillDown: () => {
      const { calendarView } = store.getSnapshot();
      patch({ calendarView: calendarView === 'years' ? 'months' : 'days' });
    },
    chooseMonth: (month) => {
      patch({ calendarMonth: month, calendarView: 'days' });
    },
    chooseYear: (year) => {
      patch({ calendarYear: year, calendarView: 'months' });
    },
    chooseTime: (index) => {
      const time = timeList[index];
      if (time !== undefined) {
        edited = true;
        showRejected(handlers.onCommit(time));
      }
    },
    blur: () => {
      if (!edited) {
        handlers.onCancel();
        return;
      }
      const value = resolveCommitValue();
      if (value === null) {
        handlers.onCancel();
        return;
      }
      const result = handlers.onCommit(value);
      if (result && result.status === 'rejected') {
        handlers.onCancel();
      }
    },
    flush: () => {
      if (!edited) {
        return;
      }
      const value = resolveCommitValue();
      if (value !== null) {
        handlers.onCommit(value);
      }
    },
    setHandlers: (next) => {
      handlers = next;
    },
  };
};
