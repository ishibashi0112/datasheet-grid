// 追加(1.11.0 / 複数選択): select エディタの `multiple: true` の状態とキーの扱いです(DOM / フレームワーク非依存。React 版と
//   Solid 版の MultiSelectCellEditor が入力欄と一覧を描き、イベントをここへ渡す)。1.7.0 の検索できる選択エディタ
//   (controllers/searchSelectEditorController)の続きで、候補にチェックが付きます。
//   - 選んだ値(selected)は候補の value の配列。開いたときはセルの値(null / undefined / '' は [])。確定する配列は候補の並びの順
//     (logic/multiSelect の orderMultiSelectValues。候補に無い値は後ろ)。
//   - Space: 検索の無い列はいつもハイライトの候補の印を切り替えます。検索のある列(search / loadOptions)は ↑ ↓ などでハイライトを
//     動かした後だけ切り替え、それ以外は文字(空白)を打ちます(2026-12-02 の決まり。打つとまた文字に戻る)。
//   - 候補を押すと印が切り替わるだけで、確定しません。Enter で確定して enterMove の向きへ、Tab で確定して左右、Escape で取り消し。
//     打った文字は確定に使いません(絞るためだけ)。
//   - フォーカスが外れたら確定します(選びかけがあるため。1 つ選ぶ select は今までどおり取り消し)。検査で拒まれたら取り消し。
//   - Backspace: 打った文字が無いときは、最後に選んだ値の印を外します(チップの入力欄と同じ)。
//   - 検索の無い列の印字キーはタイプアヘッド(label の前方一致へハイライト)。印字キー / IME の確定で開いたとき(initialText)は、
//     検索のある列はその文字で絞った状態から、無い列はその文字で探した候補へハイライトして開きます。
//   - loadOptions: 検索できる選択エディタと同じ(開いたときに 1 回、その後は打つたびに debounceMs 待って呼ぶ・中断・古い応答は捨てる・
//     失敗は status 'error' と retry)。取得した候補の label は控え、選んだ値のチップの名前に使います。
import type {
  EditorCommitDirection,
  EditorCommitResult,
  EditorEnterMove,
  GridSelectEditorOption,
} from '../model/gridTypes.unbound';
import { resolveEnterDirection } from '../logic/editorKeys';
import {
  createTypeaheadState,
  findOptionByComposedText,
  moveSelectHighlight,
  typeaheadJump,
  type SelectTypeaheadState,
} from '../logic/selectEditorState';
import { foldSearchQuery, markSelectSearchMatches, searchSelectOptions, type SelectSearchResult } from '../logic/selectSearch';
import { orderMultiSelectValues, toMultiSelectValues } from '../logic/multiSelect';
import { createValueStore } from '../logic/valueStore';
import { SELECT_SEARCH_DEBOUNCE_MS, type SearchSelectLoad, type SearchSelectStatus } from './searchSelectEditorController';

export type MultiSelectChip = { value: string; label: string };

export type MultiSelectSnapshot = {
  // 入力欄の文字(検索のある列だけ。IME の変換中の文字も)。
  text: string;
  results: readonly SelectSearchResult[];
  highlight: number;
  status: SearchSelectStatus;
  errorMessage: string | null;
  // 打った文字で絞った一覧か。
  filtered: boolean;
  // 選んでいる値(印の付いた候補。選んだ順ではなく候補の並びの順)と、そのチップの名前。
  selected: readonly string[];
  chips: readonly MultiSelectChip[];
};

export type MultiSelectEditorInit = {
  // 候補(loadOptions があるときは今の値の名前を引くためだけ)。
  options: readonly GridSelectEditorOption[];
  // 編集を始めたときのセルの値。
  value: unknown;
  initialText: string | undefined;
  // 打って絞る入力欄があるか(`search`。書いていなければ loadOptions があるとき)。
  search: boolean;
  load?: SearchSelectLoad | undefined;
  debounceMs?: number | undefined;
  // 確定する値は候補の並びの順の配列(何も変えていなければ開いたときのセルの値)。結果を返せば、フォーカスが外れたときの確定が
  //   検査で拒まれたら取り消しへ進みます。
  onCommit: (value: unknown, direction: EditorCommitDirection | undefined) => EditorCommitResult | void;
  onCancel: () => void;
  now?: (() => number) | undefined;
};

export type MultiSelectEditorHandlers = Pick<MultiSelectEditorInit, 'onCommit' | 'onCancel' | 'load'>;

export type MultiSelectKeyEventLike = {
  key: string;
  shiftKey: boolean;
  ctrlKey?: boolean | undefined;
  metaKey?: boolean | undefined;
  altKey?: boolean | undefined;
  preventDefault: () => void;
};

export type MultiSelectEditorController = {
  getSnapshot: () => MultiSelectSnapshot;
  subscribe: (listener: () => void) => () => void;
  input: (text: string, composing: boolean) => void;
  // 割り当てたキーなら true(preventDefault 済み)。IME の変換中のキーは呼ぶ側が除きます。
  keyDown: (event: MultiSelectKeyEventLike, enterMove: EditorEnterMove | undefined) => boolean;
  hover: (index: number) => void;
  // 一覧の候補を押した(印を切り替えるだけ)。
  toggle: (index: number) => void;
  // チップの「×」を押した(その値の印を外す)。
  remove: (value: string) => void;
  // 確定する値(Ctrl / ⌘ + Enter の一括入力でも使う)。
  valueToCommit: () => unknown;
  blur: () => void;
  retry: () => void;
  // 選びかけを確定する(編集していた行が表から外れたとき。印を変えていたときだけ書く)。
  flush: () => void;
  setOptions: (options: readonly GridSelectEditorOption[]) => void;
  setHandlers: (handlers: MultiSelectEditorHandlers) => void;
  attach: () => () => void;
};

const toErrorMessage = (reason: unknown): string => {
  if (reason instanceof Error) {
    return reason.message || reason.name;
  }
  return typeof reason === 'string' ? reason : String(reason);
};

export const createMultiSelectEditorController = (init: MultiSelectEditorInit): MultiSelectEditorController => {
  const { search } = init;
  const load = init.load !== undefined;
  const now = init.now ?? Date.now;
  let handlers: MultiSelectEditorHandlers = { onCommit: init.onCommit, onCancel: init.onCancel, load: init.load };
  const debounceMs = init.debounceMs ?? SELECT_SEARCH_DEBOUNCE_MS;
  let options = init.options;
  // 名前の控え(候補と、取得した候補)。
  const knownLabels = new Map<string, string>();
  const remember = (list: readonly GridSelectEditorOption[]) => {
    for (const option of list) {
      knownLabels.set(option.value, option.label);
    }
  };
  remember(options);
  // 印を変えたか(変えていなければ、確定は開いたときの値のまま = 書かない)。
  let changed = false;
  // ↑ ↓ などでハイライトを動かした後か(検索のある列の Space)。
  let navigated = false;
  let typeahead: SelectTypeaheadState = createTypeaheadState();
  const startText = search ? (init.initialText ?? '') : '';
  let query = foldSearchQuery(startText);
  let requestToken = 0;
  let abort: AbortController | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let requestedText = startText.trim();
  let attached = false;

  const chipsOf = (selected: readonly string[]): MultiSelectChip[] =>
    selected.map((value) => ({ value, label: knownLabels.get(value) ?? value }));

  const initialSelected = orderMultiSelectValues(toMultiSelectValues(init.value), options);
  const initialResults = load ? [] : searchSelectOptions(options, query);
  const startHighlight = (results: readonly SelectSearchResult[], selected: readonly string[]): number => {
    if (results.length === 0) {
      return -1;
    }
    if (query !== '') {
      return 0;
    }
    const index = results.findIndex((result) => selected.includes(result.option.value));
    return index >= 0 ? index : 0;
  };
  let initialHighlight = startHighlight(initialResults, initialSelected);
  if (!search && init.initialText) {
    const composed = findOptionByComposedText(options, init.initialText);
    const jumped = typeaheadJump(typeahead, init.initialText, now(), options);
    typeahead = jumped.state;
    initialHighlight = jumped.index ?? composed ?? initialHighlight;
  }
  const store = createValueStore<MultiSelectSnapshot>({
    text: startText,
    results: initialResults,
    highlight: initialHighlight,
    status: load ? 'loading' : 'ready',
    errorMessage: null,
    filtered: query !== '',
    selected: initialSelected,
    chips: chipsOf(initialSelected),
  });
  const patch = (next: Partial<MultiSelectSnapshot>) => {
    store.setSnapshot({ ...store.getSnapshot(), ...next });
  };

  const setSelected = (selected: readonly string[]) => {
    changed = true;
    patch({ selected, chips: chipsOf(selected) });
  };

  const toggleValue = (value: string) => {
    const { selected } = store.getSnapshot();
    setSelected(
      selected.includes(value)
        ? selected.filter((entry) => entry !== value)
        : orderMultiSelectValues([...selected, value], options),
    );
  };

  const clearTimer = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const request = (text: string) => {
    const fetchOptions = handlers.load;
    if (!fetchOptions || !attached) {
      return;
    }
    clearTimer();
    abort?.abort();
    const token = ++requestToken;
    const controller = new AbortController();
    abort = controller;
    requestedText = text;
    const folded = foldSearchQuery(text);
    patch({ status: 'loading', errorMessage: null });
    let promise: Promise<readonly GridSelectEditorOption[]>;
    try {
      promise = Promise.resolve(fetchOptions(text, controller.signal));
    } catch (reason) {
      promise = Promise.reject(reason);
    }
    promise.then(
      (loaded) => {
        if (token !== requestToken || controller.signal.aborted) {
          return;
        }
        abort = null;
        const list = Array.isArray(loaded) ? loaded : [];
        remember(list);
        const results = markSelectSearchMatches(list, folded);
        const { selected } = store.getSnapshot();
        patch({
          results,
          highlight: startHighlight(results, selected),
          status: 'ready',
          errorMessage: null,
          filtered: folded !== '',
          chips: chipsOf(selected),
        });
      },
      (reason: unknown) => {
        if (token !== requestToken || controller.signal.aborted) {
          return;
        }
        abort = null;
        patch({ results: [], highlight: -1, status: 'error', errorMessage: toErrorMessage(reason), filtered: folded !== '' });
      },
    );
  };

  const applyQuery = (text: string) => {
    const folded = foldSearchQuery(text);
    if (folded === query && !(load && store.getSnapshot().status === 'error')) {
      return;
    }
    query = folded;
    if (load) {
      clearTimer();
      abort?.abort();
      abort = null;
      requestToken += 1;
      patch({ status: 'loading', errorMessage: null, highlight: -1 });
      timer = setTimeout(() => {
        timer = null;
        request(text.trim());
      }, debounceMs);
      return;
    }
    const results = searchSelectOptions(options, folded);
    patch({ results, highlight: startHighlight(results, store.getSnapshot().selected), filtered: folded !== '' });
  };

  const valueToCommit = (): unknown => (changed ? store.getSnapshot().selected : init.value);

  const commit = (direction: EditorCommitDirection | undefined) => handlers.onCommit(valueToCommit(), direction);

  const move = (key: string) => {
    const { results, highlight, status } = store.getSnapshot();
    if (results.length === 0 || (load && status === 'loading')) {
      return;
    }
    navigated = true;
    patch({ highlight: moveSelectHighlight(key, highlight, results.length) });
  };

  const toggleHighlighted = () => {
    const { results, highlight } = store.getSnapshot();
    const result = results[highlight];
    if (result) {
      toggleValue(result.option.value);
    }
  };

  return {
    getSnapshot: store.getSnapshot,
    subscribe: store.subscribe,
    input: (text, composing) => {
      if (!search) {
        return;
      }
      navigated = false;
      if (text !== store.getSnapshot().text) {
        patch({ text });
      }
      if (!composing) {
        applyQuery(text);
      }
    },
    keyDown: (event, enterMove) => {
      const { key } = event;
      const modified = event.ctrlKey === true || event.metaKey === true || event.altKey === true;
      if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'PageDown' || key === 'PageUp') {
        event.preventDefault();
        typeahead = createTypeaheadState();
        move(key);
        return true;
      }
      // 検索の無い列だけ Home / End で先頭 / 末尾(検索のある列は入力欄のカーソルの移動)。
      if (!search && (key === 'Home' || key === 'End')) {
        event.preventDefault();
        move(key);
        return true;
      }
      // 変更(1.11.0 の実アプリの点検 ED2-01): 印を切り替えたら頭文字の先読みの文字を忘れます(「a Space b」の b が「ab」と
      //   読まれて当たらなかった)。
      if (key === ' ' && !modified && (!search || navigated)) {
        event.preventDefault();
        typeahead = createTypeaheadState();
        toggleHighlighted();
        return true;
      }
      // 追加(1.11.0 の実アプリの点検 ED4-02): 検索のある列で文字を打ってあるときの Enter は、ハイライトの候補にまだ印が無ければ
      //   足して打った文字を消します(Notion / Jira と同じ。閉じない)。打った文字が無いとき・ハイライトの候補に印があるとき・
      //   当たる候補が無いとき・取得中は確定。
      if (key === 'Enter' && !modified && search && store.getSnapshot().text.trim() !== '') {
        const { results, highlight, selected, status } = store.getSnapshot();
        const result = load && status === 'loading' ? undefined : results[highlight];
        if (result && !selected.includes(result.option.value)) {
          event.preventDefault();
          toggleValue(result.option.value);
          navigated = false;
          patch({ text: '' });
          applyQuery('');
          return true;
        }
      }
      if (key === 'Enter' && load && store.getSnapshot().status === 'error' && store.getSnapshot().text.trim() !== '') {
        event.preventDefault();
        request(requestedText);
        return true;
      }
      if (key === 'Enter' || key === 'Tab') {
        event.preventDefault();
        commit(key === 'Enter' ? resolveEnterDirection(enterMove) : event.shiftKey ? 'left' : 'right');
        return true;
      }
      if (key === 'Escape') {
        event.preventDefault();
        handlers.onCancel();
        return true;
      }
      if (key === 'Backspace' && !modified && store.getSnapshot().text === '') {
        const { selected } = store.getSnapshot();
        event.preventDefault();
        if (selected.length > 0) {
          setSelected(selected.slice(0, -1));
        }
        return true;
      }
      if (!search && key.length === 1 && !modified) {
        event.preventDefault();
        const jumped = typeaheadJump(typeahead, key, now(), store.getSnapshot().results.map((result) => result.option));
        typeahead = jumped.state;
        if (jumped.index !== null) {
          patch({ highlight: jumped.index });
        }
        return true;
      }
      return false;
    },
    hover: (index) => {
      const { results, highlight, status } = store.getSnapshot();
      if (load && status === 'loading') {
        return;
      }
      if (index !== highlight && index >= 0 && index < results.length) {
        patch({ highlight: index });
      }
    },
    toggle: (index) => {
      const result = store.getSnapshot().results[index];
      if (result) {
        if (index !== store.getSnapshot().highlight) {
          patch({ highlight: index });
        }
        toggleValue(result.option.value);
      }
    },
    remove: (value) => {
      const { selected } = store.getSnapshot();
      if (selected.includes(value)) {
        setSelected(selected.filter((entry) => entry !== value));
      }
    },
    valueToCommit,
    blur: () => {
      const result = commit(undefined);
      if (result && result.status === 'rejected') {
        handlers.onCancel();
      }
    },
    retry: () => {
      if (load) {
        request(requestedText);
      }
    },
    flush: () => {
      if (changed) {
        commit(undefined);
      }
    },
    setOptions: (next) => {
      if (next === options) {
        return;
      }
      const same = next.length === options.length && next.every((option, index) => option === options[index]);
      options = next;
      remember(next);
      if (same) {
        return;
      }
      const { results: before, highlight, selected } = store.getSnapshot();
      if (load) {
        patch({ chips: chipsOf(selected) });
        return;
      }
      const kept = before[highlight]?.option.value;
      const results = searchSelectOptions(options, query);
      const keptIndex = kept === undefined ? -1 : results.findIndex((result) => result.option.value === kept);
      patch({
        results,
        highlight: keptIndex >= 0 ? keptIndex : startHighlight(results, selected),
        chips: chipsOf(selected),
      });
    },
    setHandlers: (next) => {
      handlers = next.load === undefined && load ? { ...next, load: handlers.load } : next;
    },
    attach: () => {
      attached = true;
      if (load) {
        request(requestedText);
      }
      return () => {
        attached = false;
        clearTimer();
        abort?.abort();
        abort = null;
        requestToken += 1;
      };
    },
  };
};