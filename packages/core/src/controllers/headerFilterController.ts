// 追加(1.17.0 / 見出しのフィルター欄): 欄の段の打ちかけ・待ち・IME・読めない印・書き直し・キーの扱いです(DOM / フレームワーク
//   非依存。React 版と Solid 版の GridHeaderFilterRow が欄を描き、イベントをここへ渡す)。
//   - 打った文字は、打ち終えて 300ms 後(HEADER_FILTER_DEBOUNCE_MS)に記述子へ読んで適用します。Enter はすぐ。IME の変換中は
//     適用しません(確定してから待つ)。読めない式は適用せず invalid の印を付けます。
//   - フォーカスのある欄だけ打ちかけ(draft)を持ちます。ほかの欄は記述子から作った文字です(フィルター画面・チップ・applyState の
//     変更がそのまま出る)。フォーカスのある欄も、打ちかけが無ければ(適用済み)ほかの所の変更で書き直します。
//   - 欄を離れたら、待っている文字を適用し(読めなければ捨てる)、打ちかけを捨てて記述子の書き方に戻します(全角や「=1000」は
//     「1000」に)。
//   - キー: Enter = すぐ適用して欄に留まる / Escape = 打ちかけを戻して表へ / ↓ = 表の 1 行目の同じ列へ / Tab・Shift+Tab = 次・前の欄
//     (欄の無い列は飛ばす。最後の欄の Tab は表の 1 行目の最初の列、最初の欄の Shift+Tab は表へ)/ Alt+↓ = その列のフィルター画面。
//     条件のボタンのある欄では、ボタンも Tab の止まりです(並びどおり ボタン → 欄。1.17.0 の実アプリの点検で 5 本が「キーで届かない」)。
//     要約と選ぶ型のボタンの Delete / Backspace はその列の条件を外します(× と同じ)。
//   - ほかの所(applyState・フィルター画面・チップ)でフォーカスのある欄の列の条件が変わったら、適用していない打ちかけは捨てて
//     新しい条件を出します(残すと待ちの後に打ちかけが新しい条件を上書きしていた。1.17.0 の実アプリの点検で 5 本)。IME の変換中だけは
//     残します(変換を壊さない)。
import type {
  ColumnFilterTypeOption,
  ColumnFilterUiType,
  ColumnFilterValue,
  GridHeaderFiltersOptions,
} from '../model/gridTypes.unbound';
import { isSyntheticColumnKey } from '../logic/detailRow';
import {
  defaultHeaderFilterOperator,
  describeHeaderFilterView,
  headerFilterTextForOperator,
  resolveHeaderFilterField,
  isValuelessHeaderFilterOperator,
  readHeaderFilterInput,
  typedHeaderFilterOperator,
  type HeaderFilterField,
  type HeaderFilterOperator,
} from '../logic/headerFilter';
import { isSameColumnFilterValue } from '../logic/gridState';
import type { FilterLocaleText } from '../logic/localeTextFilters';
import { createValueStore } from '../logic/valueStore';

// 打ち終えてから適用するまでの待ち(serverSide の問い合わせの待ちと同じ)。
export const HEADER_FILTER_DEBOUNCE_MS = 300;

// 欄のある列です(見えている順。合成列と欄を出さない列は入れない)。field 'choice' = select / set の列(フィルター画面を開くボタン)。
export type HeaderFilterColumnInfo = {
  key: string;
  field: HeaderFilterField | 'choice';
  // 列のフィルターの種類('auto' は推定した後の種類)。
  filterType: ColumnFilterUiType;
  // 条件のボタンがあるか。
  withOperators: boolean;
};

export type HeaderFilterControllerArgs = {
  columns: readonly HeaderFilterColumnInfo[];
  columnFilters: Readonly<Record<string, ColumnFilterValue>>;
  texts?: FilterLocaleText | undefined;
  setColumnFilter: (columnKey: string, value: ColumnFilterValue) => void;
  clearColumnFilter: (columnKey: string) => void;
  // 欄へフォーカスを移す(列が横の仮想化で描かれていなければ、見える所へ動かしてから)。part 'operator' は条件のボタン
  //   (ボタンの無い欄は欄そのもの)。
  focusField: (columnKey: string, part?: HeaderFilterFieldPart | undefined) => void;
  // 表へ戻る(column = 表の 1 行目のその列 / firstColumn = 表の 1 行目の最初の列 / keep = アクティブセルを変えない)。
  focusGrid: (target: HeaderFilterGridTarget) => void;
  // その列のフィルター画面を開く。
  openPopover: (columnKey: string) => void;
  // 開いているフィルター画面の列(無ければ null)と、それを閉じる('opener' = 開いた欄へフォーカスを戻す / 'none' = 戻さない)。
  //   欄を押したら開いているフィルター画面を閉じます(1.17.0 の実アプリの点検 HF2-01。欄の pointerdown はシェルへ伝えないので、
  //   フィルター画面の「外を押したら閉じる」が届かなかった)。
  popoverColumnKey?: string | null | undefined;
  closePopover?: ((restoreFocus: 'opener' | 'none') => void) | undefined;
};

// 欄の中の部品('field' = 入力欄・要約・選ぶ型のボタン / 'operator' = 条件のボタン)。
export type HeaderFilterFieldPart = 'field' | 'operator';

export type HeaderFilterGridTarget = { kind: 'column'; columnKey: string } | { kind: 'firstColumn' } | { kind: 'keep' };

// フォーカスのある欄の打ちかけです。
export type HeaderFilterDraft = {
  columnKey: string;
  text: string;
  operator: HeaderFilterOperator | null;
  // 適用していない文字がある(待っている / 変換中 / 読めない)。
  pending: boolean;
  composing: boolean;
  invalid: boolean;
  // 最後に知った記述子(ほかの所の変更を見分ける)。
  known: ColumnFilterValue | undefined;
};

export type HeaderFilterSnapshot = {
  // フォーカスのある欄の列(列の仮想化で描き続けるため)。
  focusedColumnKey: string | null;
  draft: HeaderFilterDraft | null;
};

// 欄の見え方(描く側が使う)。
export type HeaderFilterFieldView =
  | {
      type: 'input';
      text: string;
      operator: HeaderFilterOperator | null;
      invalid: boolean;
      // 列に条件が掛かっているか(アクセント色の枠)。
      active: boolean;
    }
  | { type: 'summary'; active: true }
  | { type: 'choice'; active: boolean };

// 欄のある列を選びます(見えている順の列から。合成列・filterType の無い列・headerFilter: false の列は欄を出さない)。
//   条件のボタンは列の headerFilter.operators > グリッドの headerFilters.operators(select / set / custom は出さない)。
export const resolveHeaderFilterColumns = <
  C extends {
    key: string;
    filterType?: ColumnFilterTypeOption | undefined;
    headerFilter?: false | GridHeaderFiltersOptions | undefined;
  },
>(
  columns: readonly C[],
  options: boolean | GridHeaderFiltersOptions | undefined,
  resolveFilterType: (column: C) => ColumnFilterUiType,
): HeaderFilterColumnInfo[] => {
  const gridOperators = typeof options === 'object' && options !== null && options.operators === true;
  const result: HeaderFilterColumnInfo[] = [];
  for (const column of columns) {
    if (isSyntheticColumnKey(column.key) || column.filterType === undefined || column.headerFilter === false) {
      continue;
    }
    const filterType = resolveFilterType(column);
    const field = resolveHeaderFilterField(filterType);
    const columnOperators =
      typeof column.headerFilter === 'object' && column.headerFilter !== null ? column.headerFilter.operators : undefined;
    result.push({
      key: column.key,
      field,
      filterType,
      withOperators: field !== 'choice' && filterType !== 'custom' && (columnOperators ?? gridOperators),
    });
  }
  return result;
};

// 中央のペインで、フォーカスのある欄の列が横の仮想化で描く範囲から外れても描き続けるための並びです(React 版と Solid 版で共有)。
//   列の並びの位置へ差し込みます(末尾へ足すと、フォーカスのある要素を DOM の中で動かすことになり、Solid の reconciler の
//   moveBefore がフォーカスを保ったままその要素を見える所までスクロールして戻していた = レビュー B-1)。
export const withFocusedHeaderFilterEntry = <E extends { column: { key: string }; paneLocalStart: number }>(
  renderEntries: readonly E[],
  paneEntries: readonly E[],
  focusedKey: string | null,
): readonly E[] => {
  if (focusedKey === null || renderEntries.some((entry) => entry.column.key === focusedKey)) {
    return renderEntries;
  }
  const focused = paneEntries.find((entry) => entry.column.key === focusedKey);
  if (focused === undefined) {
    return renderEntries;
  }
  const index = renderEntries.findIndex((entry) => entry.paneLocalStart > focused.paneLocalStart);
  return index < 0 ? [...renderEntries, focused] : [...renderEntries.slice(0, index), focused, ...renderEntries.slice(index)];
};

export type HeaderFilterKeyEventLike = {
  key: string;
  shiftKey: boolean;
  altKey: boolean;
  ctrlKey?: boolean | undefined;
  metaKey?: boolean | undefined;
  isComposing?: boolean | undefined;
  preventDefault: () => void;
};

export type HeaderFilterController = {
  update: (args: HeaderFilterControllerArgs) => void;
  getSnapshot: () => HeaderFilterSnapshot;
  subscribe: (listener: () => void) => () => void;
  // 列の欄の見え方(描くたびに呼ぶ)。columnFilters は描く側の今の値(update はコミットの後なので、描く間は前の値のことがある)。
  viewOf: (
    column: HeaderFilterColumnInfo,
    columnFilters?: Readonly<Record<string, ColumnFilterValue>>,
  ) => HeaderFilterFieldView;
  focus: (columnKey: string) => void;
  blur: (columnKey: string) => void;
  input: (columnKey: string, text: string) => void;
  compositionStart: (columnKey: string) => void;
  compositionEnd: (columnKey: string, text: string) => void;
  // 条件のボタンで条件を選んだ。
  setOperator: (columnKey: string, operator: HeaderFilterOperator) => void;
  // 欄の × / 要約の ×(要約は列のフィルターを外す。欄は空にする = 複合の列は条件だけ)。
  clear: (columnKey: string) => void;
  // 割り当てたキーなら true(preventDefault 済み)。part は押した部品(省略 = 'field')。
  keyDown: (columnKey: string, event: HeaderFilterKeyEventLike, part?: HeaderFilterFieldPart | undefined) => boolean;
  // 欄の段の中で押した(開いているフィルター画面を閉じる。summary = 要約・選ぶ型のボタン = その列の画面は開閉の切り替えに任せる)。
  pointerDown: (columnKey: string, target: 'summary' | 'field') => void;
  // 要約・選ぶ型のボタンを押した / Enter・Space(その列のフィルター画面が開いていれば閉じ、無ければ開く)。
  activate: (columnKey: string) => void;
  // 表の 1 行目で ↑ を押した(その列に欄があれば欄へ移って true)。null = 行が無い表(最後にいた欄、無ければ最初の欄へ)。
  enterFromGrid: (columnKey: string | null) => boolean;
  dispose: () => void;
};

const NO_FILTERS: Readonly<Record<string, ColumnFilterValue>> = {};

export const createHeaderFilterController = (options?: {
  now?: (() => Date) | undefined;
  debounceMs?: number | undefined;
}): HeaderFilterController => {
  const now = options?.now ?? (() => new Date());
  const debounceMs = options?.debounceMs ?? HEADER_FILTER_DEBOUNCE_MS;
  let args: HeaderFilterControllerArgs = {
    columns: [],
    columnFilters: NO_FILTERS,
    setColumnFilter: () => {},
    clearColumnFilter: () => {},
    focusField: () => {},
    focusGrid: () => {},
    openPopover: () => {},
  };
  const store = createValueStore<HeaderFilterSnapshot>({ focusedColumnKey: null, draft: null });
  let timer: ReturnType<typeof setTimeout> | null = null;
  // 最後にフォーカスのあった欄の列(行の無い表の ↑ で戻る先)。
  let lastFocusedKey: string | null = null;

  const clearTimer = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };
  const columnOf = (columnKey: string) => args.columns.find((column) => column.key === columnKey);
  // 打てる欄か(要約・選ぶ型のボタンではない)。
  const isInputView = (column: HeaderFilterColumnInfo): boolean => {
    if (column.field === 'choice') {
      return false;
    }
    const draft = store.getSnapshot().draft;
    if (draft !== null && draft.columnKey === column.key) {
      return true;
    }
    return describeHeaderFilterView(args.columnFilters[column.key], column.field, column.withOperators).type === 'input';
  };
  const setDraft = (draft: HeaderFilterDraft | null) => {
    const snapshot = store.getSnapshot();
    store.setSnapshot({ ...snapshot, draft });
  };

  // 記述子から作った欄の文字と条件(打ちかけの元)。
  const baseOf = (column: HeaderFilterColumnInfo, value: ColumnFilterValue | undefined) => {
    if (column.field === 'choice') {
      return null;
    }
    const view = describeHeaderFilterView(value, column.field, column.withOperators);
    return view.type === 'input' ? view : null;
  };

  // 打ちかけを読んで適用します。読めなければ invalid の印だけ(適用しない)。
  const apply = (columnKey: string) => {
    clearTimer();
    const snapshot = store.getSnapshot();
    const draft = snapshot.draft;
    const column = columnOf(columnKey);
    if (draft === null || draft.columnKey !== columnKey || column === undefined || column.field === 'choice' || draft.composing) {
      return;
    }
    const current = args.columnFilters[columnKey];
    const result = readHeaderFilterInput({
      field: column.field,
      filterType: column.filterType,
      operator: draft.operator,
      text: draft.text,
      current,
      texts: args.texts,
      today: now(),
    });
    if (result.type === 'invalid') {
      setDraft({ ...draft, pending: true, invalid: true });
      return;
    }
    const next: ColumnFilterValue | undefined = result.type === 'clear' ? undefined : result.value;
    // 適用した後も、フォーカスのある間は打った文字のまま(「10..」を「>=10」に書き換えない)。条件のボタンは打った式に合わせます
    //   (記号や範囲を書いた式のときだけ。値だけなら今のボタンの条件で読んでいる)。
    //   打ちかけは記述子を書く前に「適用済み」にします(書いた変更が同じ呼び出しの中で update に届いても、ほかの所の変更と見ない)。
    const typed = column.withOperators && result.type === 'set' ? typedHeaderFilterOperator(column.field, draft.text, now()) : null;
    setDraft({ ...draft, operator: typed ?? draft.operator, pending: false, invalid: false, known: next });
    if (result.type === 'clear') {
      if (current !== undefined) {
        args.clearColumnFilter(columnKey);
      }
    } else if (current === undefined || !isSameColumnFilterValue(current, result.value)) {
      args.setColumnFilter(columnKey, result.value);
    }
  };

  const schedule = (columnKey: string) => {
    clearTimer();
    timer = setTimeout(() => {
      timer = null;
      apply(columnKey);
    }, debounceMs);
  };

  const ensureDraft = (columnKey: string): HeaderFilterDraft | null => {
    const draft = store.getSnapshot().draft;
    if (draft !== null && draft.columnKey === columnKey) {
      return draft;
    }
    const column = columnOf(columnKey);
    if (column === undefined || column.field === 'choice') {
      return null;
    }
    const current = args.columnFilters[columnKey];
    const base = baseOf(column, current);
    if (base === null) {
      return null;
    }
    return {
      columnKey,
      text: base.text,
      operator: base.operator,
      pending: false,
      composing: false,
      invalid: false,
      known: current,
    };
  };

  // 打ちかけを捨てる(待っている適用も止める)。
  const dropDraft = () => {
    clearTimer();
    setDraft(null);
  };

  const moveBy = (columnKey: string, delta: 1 | -1): void => {
    const index = args.columns.findIndex((column) => column.key === columnKey);
    const next = index < 0 ? undefined : args.columns[index + delta];
    if (next !== undefined) {
      // 前へ(Shift+Tab)は欄そのもの、次へ(Tab)は条件のボタンから(並びどおり)。
      args.focusField(next.key, delta === 1 && next.withOperators ? 'operator' : 'field');
      return;
    }
    // 最後の欄の Tab は表の 1 行目の最初の列へ、最初の欄の Shift+Tab は表へ(アクティブセルはそのまま)。
    args.focusGrid(delta === 1 ? { kind: 'firstColumn' } : { kind: 'keep' });
  };

  return {
    update: (nextArgs) => {
      args = nextArgs;
      const snapshot = store.getSnapshot();
      // フォーカスのある欄の列が無くなった(列を隠した・欄を外した。消えた要素は blur を出さないことがある)。
      if (snapshot.focusedColumnKey !== null && columnOf(snapshot.focusedColumnKey) === undefined) {
        clearTimer();
        store.setSnapshot({ focusedColumnKey: null, draft: null });
        return;
      }
      const draft = snapshot.draft;
      if (draft === null) {
        return;
      }
      const column = columnOf(draft.columnKey);
      if (column === undefined || column.field === 'choice') {
        // 欄が無くなった(列を隠した・欄を外した)。
        dropDraft();
        return;
      }
      const current = args.columnFilters[draft.columnKey];
      const changed =
        current === undefined || draft.known === undefined ? current !== draft.known : !isSameColumnFilterValue(current, draft.known);
      if (!changed) {
        return;
      }
      if (draft.composing) {
        // IME の変換中は書き直さない(変換を壊さない。確定した文字の適用で上書きする)。
        setDraft({ ...draft, known: current });
        return;
      }
      // 変更(1.17.0 の実アプリの点検 HF1-04 ほか): 適用していない打ちかけがあっても、ほかの所の変更を出します(打ちかけと待ちは
      //   捨てる)。残すと 300ms 後に打ちかけが applyState などの条件を上書きしていた。
      if (draft.pending) {
        clearTimer();
      }
      // ほかの所で変わった: 記述子の書き方へ書き直す(欄で表せなくなったら打ちかけを捨てて要約に)。
      const base = baseOf(column, current);
      setDraft(
        base === null
          ? null
          : { ...draft, text: base.text, operator: base.operator, pending: false, invalid: false, known: current },
      );
    },
    getSnapshot: store.getSnapshot,
    subscribe: store.subscribe,
    viewOf: (column, columnFilters = args.columnFilters) => {
      const current = columnFilters[column.key];
      if (column.field === 'choice') {
        return { type: 'choice', active: current !== undefined };
      }
      const draft = store.getSnapshot().draft;
      if (draft !== null && draft.columnKey === column.key) {
        return { type: 'input', text: draft.text, operator: draft.operator, invalid: draft.invalid, active: current !== undefined };
      }
      const view = describeHeaderFilterView(current, column.field, column.withOperators);
      return view.type === 'input'
        ? { type: 'input', text: view.text, operator: view.operator, invalid: false, active: current !== undefined }
        : { type: 'summary', active: true };
    },
    focus: (columnKey) => {
      lastFocusedKey = columnKey;
      const snapshot = store.getSnapshot();
      if (snapshot.focusedColumnKey === columnKey && snapshot.draft?.columnKey === columnKey) {
        return;
      }
      if (snapshot.draft !== null && snapshot.draft.columnKey !== columnKey) {
        // 前の欄の待っている文字を適用してから移る。
        if (snapshot.draft.pending && !snapshot.draft.invalid) {
          apply(snapshot.draft.columnKey);
        }
        clearTimer();
      }
      store.setSnapshot({ focusedColumnKey: columnKey, draft: ensureDraft(columnKey) });
    },
    blur: (columnKey) => {
      const snapshot = store.getSnapshot();
      if (snapshot.focusedColumnKey !== columnKey) {
        return;
      }
      const draft = snapshot.draft;
      if (draft !== null && draft.columnKey === columnKey && draft.pending && !draft.invalid && !draft.composing) {
        apply(columnKey);
      }
      clearTimer();
      // 読めない文字は捨て、記述子の書き方へ戻す。
      store.setSnapshot({ focusedColumnKey: null, draft: null });
    },
    input: (columnKey, text) => {
      const draft = ensureDraft(columnKey);
      if (draft === null) {
        return;
      }
      if (draft.text === text && draft.pending) {
        return;
      }
      setDraft({ ...draft, text, pending: true, invalid: draft.composing ? draft.invalid : false });
      if (!draft.composing) {
        schedule(columnKey);
      }
    },
    compositionStart: (columnKey) => {
      const draft = ensureDraft(columnKey);
      if (draft === null) {
        return;
      }
      clearTimer();
      setDraft({ ...draft, composing: true, pending: true });
    },
    compositionEnd: (columnKey, text) => {
      const draft = ensureDraft(columnKey);
      if (draft === null) {
        return;
      }
      setDraft({ ...draft, text, composing: false, pending: true, invalid: false });
      schedule(columnKey);
    },
    setOperator: (columnKey, operator) => {
      const draft = ensureDraft(columnKey);
      if (draft === null) {
        return;
      }
      // 空白 / 空白でない は値を読まない(欄を空にする)。どの条件もすぐ適用します(値が空なら条件を外す)。条件の一覧から戻った
      //   欄へ描く側がフォーカスを戻すので、この欄をフォーカスのある欄にしておきます(選んだ条件を打ちかけに残す)。
      // 変更(1.17.0 の実アプリの点検 HF1-01): 記号や範囲を書いた式(`>1000`)なら値だけを残します(式が選んだ条件に勝って、ボタンと
      //   条件が食い違っていた)。
      const column = columnOf(columnKey);
      const text =
        isValuelessHeaderFilterOperator(operator) || (draft.operator !== null && isValuelessHeaderFilterOperator(draft.operator))
          ? ''
          : column !== undefined && column.field !== 'choice'
            ? headerFilterTextForOperator(column.field, draft.text, operator)
            : draft.text;
      store.setSnapshot({ focusedColumnKey: columnKey, draft: { ...draft, operator, text, pending: true, invalid: false, composing: false } });
      apply(columnKey);
    },
    clear: (columnKey) => {
      const column = columnOf(columnKey);
      if (column === undefined) {
        return;
      }
      const current = args.columnFilters[columnKey];
      const field = column.field;
      if (field === 'choice' || describeHeaderFilterView(current, field, column.withOperators).type === 'summary') {
        // 要約(と選ぶ型のボタン)の × は列のフィルターを外す(チップの × と同じ)。
        const draft = store.getSnapshot().draft;
        if (draft !== null && draft.columnKey === columnKey) {
          dropDraft();
        }
        if (current !== undefined) {
          args.clearColumnFilter(columnKey);
        }
        return;
      }
      const draft = ensureDraft(columnKey);
      if (draft === null) {
        return;
      }
      // 空白 / 空白でない の欄は既定の条件に戻す。描く側が欄へフォーカスを移すので、この欄をフォーカスのある欄にします。
      const operator =
        draft.operator !== null && isValuelessHeaderFilterOperator(draft.operator) ? defaultHeaderFilterOperator(field) : draft.operator;
      store.setSnapshot({ focusedColumnKey: columnKey, draft: { ...draft, text: '', operator, pending: true, invalid: false, composing: false } });
      apply(columnKey);
    },
    keyDown: (columnKey, event, part = 'field') => {
      if (event.isComposing) {
        return false;
      }
      const modifier = event.ctrlKey === true || event.metaKey === true;
      switch (event.key) {
        case 'Enter': {
          if (modifier || event.altKey) {
            return false;
          }
          event.preventDefault();
          const column = columnOf(columnKey);
          if (column?.field === 'choice') {
            args.openPopover(columnKey);
            return true;
          }
          if (part === 'operator') {
            // 条件のボタンの Enter は値の欄へ。
            args.focusField(columnKey, 'field');
            return true;
          }
          const draft = store.getSnapshot().draft;
          if (draft !== null && draft.columnKey === columnKey && draft.pending) {
            apply(columnKey);
          }
          return true;
        }
        case 'Escape': {
          event.preventDefault();
          dropDraft();
          store.setSnapshot({ focusedColumnKey: null, draft: null });
          args.focusGrid({ kind: 'keep' });
          return true;
        }
        case 'ArrowDown': {
          if (modifier) {
            return false;
          }
          event.preventDefault();
          if (event.altKey) {
            args.openPopover(columnKey);
            return true;
          }
          args.focusGrid({ kind: 'column', columnKey });
          return true;
        }
        case 'Tab': {
          if (modifier || event.altKey) {
            return false;
          }
          event.preventDefault();
          const column = columnOf(columnKey);
          const hasOperator = column !== undefined && column.withOperators && isInputView(column);
          if (part === 'operator' && !event.shiftKey) {
            // 条件のボタン → 同じ列の値の欄。
            args.focusField(columnKey, 'field');
            return true;
          }
          if (part === 'field' && event.shiftKey && hasOperator) {
            // 値の欄 → 同じ列の条件のボタン。
            args.focusField(columnKey, 'operator');
            return true;
          }
          moveBy(columnKey, event.shiftKey ? -1 : 1);
          return true;
        }
        case 'Delete':
        case 'Backspace': {
          // 要約と選ぶ型のボタンは条件を外す(欄の中の Delete / Backspace は文字を消す)。
          const column = columnOf(columnKey);
          if (modifier || event.altKey || part !== 'field' || column === undefined || isInputView(column)) {
            return false;
          }
          event.preventDefault();
          if (args.columnFilters[columnKey] !== undefined) {
            const draft = store.getSnapshot().draft;
            if (draft !== null && draft.columnKey === columnKey) {
              dropDraft();
            }
            args.clearColumnFilter(columnKey);
          }
          return true;
        }
        default:
          return false;
      }
    },
    pointerDown: (columnKey, target) => {
      const opened = args.popoverColumnKey ?? null;
      if (opened === null || (target === 'summary' && opened === columnKey)) {
        return;
      }
      args.closePopover?.('none');
    },
    activate: (columnKey) => {
      if ((args.popoverColumnKey ?? null) === columnKey && args.closePopover !== undefined) {
        args.closePopover('opener');
        return;
      }
      args.openPopover(columnKey);
    },
    enterFromGrid: (columnKey) => {
      // 行の無い表(絞り込みで 0 行): 最後にいた欄、無ければ最初の欄へ(1.17.0 の実アプリの点検 HF1-02 / HF3-03。表から欄へ
      //   戻る道が無かった)。
      const target =
        columnKey !== null
          ? columnKey
          : lastFocusedKey !== null && columnOf(lastFocusedKey) !== undefined
            ? lastFocusedKey
            : (args.columns[0]?.key ?? null);
      if (target === null || columnOf(target) === undefined) {
        return false;
      }
      args.focusField(target);
      return true;
    },
    dispose: () => {
      clearTimer();
    },
  };
};

// 型だけの宣言です(ブラウザに process は無く、利用側のバンドラが process.env.NODE_ENV を文字列へ置き換える)。
declare const process: { env: { NODE_ENV?: string } };
let warnedWithoutColumnFilter = false;
// 追加(1.17.0): enableColumnFilter={false} の表で headerFilters を書いたら開発時に 1 回だけ知らせます(欄は出さない)。
export const warnHeaderFiltersWithoutColumnFilter = (): void => {
  if (process.env.NODE_ENV === 'production' || warnedWithoutColumnFilter) {
    return;
  }
  warnedWithoutColumnFilter = true;
  console.warn(
    '[spreadsheet-grid] headerFilters は enableColumnFilter={false} の表では出しません(列フィルターを止めているため)。\n' +
      '[spreadsheet-grid] headerFilters are not shown when enableColumnFilter={false} (column filters are turned off).',
  );
};