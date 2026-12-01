// 追加(1.7.0 / 検索できる選択エディタ): select エディタの `search`(打って絞り込む)の状態とキーの扱いです(DOM / フレームワーク
//   非依存。React 版と Solid 版の SearchSelectCellEditor が入力欄と一覧を描き、イベントをここへ渡す)。
//   - 入力欄の文字(text)・絞った一覧(results)・ハイライト(highlight。-1 = 無し)・取得の状態(status)を 1 つのスナップショットで
//     持ち、変わるたびに知らせます(subscribe / getSnapshot。React は useSyncExternalStore、Solid は signal へ写す)。
//   - 開いたとき: F2 / Enter / ダブルクリックは今の値の名前を入力欄に出し(全部選んだ状態はエディタが作る)、一覧は全件で今の値の
//     候補をハイライト。印字キー / IME の確定で開いたとき(initialText)はその文字で絞った状態から。
//   - ハイライト: 候補だけの列は絞った結果の 1 件目、allowFreeText の列は無しから始め、↓ で候補へ入る(↑ で無しへ戻る)。打った
//     文字が空なら開いたときと同じ(今の値の候補)。
//   - Enter / Tab: ハイライトの候補を確定(onCommit に候補を添える = fillRow)。ハイライトが無ければ、打っていなければ今の値のまま
//     (書かない)、allowFreeText の列は打った文字(名前と同じなら、その候補)を、候補だけの列は何もしない。Escape は取り消し。
//     開いたときに今の値が一覧に無ければハイライトは無し(F2 → Enter で 1 件目へ書き換えない。↓ で候補へ入る)。
//   - フォーカスが外れたとき: 候補だけの列は取り消し(今までの select と同じ)、allowFreeText の列は打った文字を確定(text
//     エディタと同じ。打っていなければ取り消し、検査で拒まれたら取り消し)。
//   - IME: 変換中の文字では絞らず(input の composing)、確定したときに絞ります。変換中のキーはエディタが先に除きます。
//   - loadOptions: 開いたときに今の文字で 1 回、その後は打つたびに debounceMs(既定 200ms)待ってから呼びます。前の要求は
//     signal で中断し、古い応答は捨てます(要求の番号)。取得中は前の一覧を見せたまま(status 'loading')、失敗は status 'error'
//     (retry で同じ文字を取り直す)。キャッシュは持ちません。
import type {
  EditorCommitDirection,
  EditorCommitResult,
  EditorEnterMove,
  GridSelectEditorOption,
} from '../model/gridTypes.unbound';
import { resolveEnterDirection } from '../logic/editorKeys';
import { moveHighlight, SELECT_PAGE_STEP } from '../logic/selectEditorState';
import {
  findSelectOptionByLabel,
  foldSearchQuery,
  markSelectSearchMatches,
  searchSelectOptions,
  type SelectSearchResult,
} from '../logic/selectSearch';
import { createValueStore } from '../logic/valueStore';

export const SELECT_SEARCH_DEBOUNCE_MS = 200;

export type SearchSelectStatus = 'ready' | 'loading' | 'error';

export type SearchSelectSnapshot = {
  // 入力欄の文字(IME の変換中の文字も)。
  text: string;
  results: readonly SelectSearchResult[];
  highlight: number;
  status: SearchSelectStatus;
  // 取得に失敗したときの理由(Error の message)。
  errorMessage: string | null;
  // 打った文字で絞った一覧か(false = 開いたときの全件)。0 件の文言(「候補がありません」/「一致する候補がありません」)に使う。
  filtered: boolean;
};

export type SearchSelectLoad = (query: string, signal: AbortSignal) => Promise<readonly GridSelectEditorOption[]>;

export type SearchSelectEditorInit = {
  // 候補(loadOptions があるときは今の値の名前を引くためだけ)。
  options: readonly GridSelectEditorOption[];
  // 編集を始めたときのセルの値。
  value: unknown;
  // 印字キー / IME の確定で開いたときの文字(F2 / Enter / ダブルクリックでは undefined)。
  initialText: string | undefined;
  // 今の値が候補に無いときに入力欄へ出す文字(列の valueFormatter の文字。loadOptions の列で名前を出すため)。
  displayText?: string | undefined;
  allowFreeText: boolean;
  load?: SearchSelectLoad | undefined;
  debounceMs?: number | undefined;
  // 候補を選んだ確定は option を添えます(fillRow)。打った文字の確定は option 無し。結果を返せば、フォーカスが外れたときの
  //   確定が検査で拒まれたら取り消しへ進みます(text エディタと同じ。開いたまま残さない)。
  //   追加(実アプリの点検 S2-01 / S3-01): typedAfter は、取得中の Enter / Tab で確定を待っている間に打った文字です(確定して
  //   動いた先のセルの打ち始めにする)。
  onCommit: (
    value: unknown,
    direction: EditorCommitDirection | undefined,
    option?: GridSelectEditorOption,
    typedAfter?: string,
  ) => EditorCommitResult | void;
  onCancel: () => void;
};

export type SearchSelectEditorHandlers = Pick<SearchSelectEditorInit, 'onCommit' | 'onCancel' | 'load'>;

export type SearchSelectKeyEventLike = {
  key: string;
  shiftKey: boolean;
  ctrlKey?: boolean | undefined;
  metaKey?: boolean | undefined;
  altKey?: boolean | undefined;
  preventDefault: () => void;
};

export type SearchSelectEditorController = {
  getSnapshot: () => SearchSelectSnapshot;
  subscribe: (listener: () => void) => () => void;
  // 入力欄の文字が変わった(composing = IME の変換中)。
  input: (text: string, composing: boolean) => void;
  // 割り当てたキーなら true(preventDefault 済み)。IME の変換中のキーは呼ぶ側が除きます。
  keyDown: (event: SearchSelectKeyEventLike, enterMove: EditorEnterMove | undefined) => boolean;
  hover: (index: number) => void;
  // 一覧の候補を押した(方向なしの確定)。
  choose: (index: number) => void;
  blur: () => void;
  retry: () => void;
  // 打ちかけを確定する(編集していた行が表から外れたとき。allowFreeText の列で打っていたときだけ書く)。
  flush: () => void;
  // 行で決まる候補が変わった(loadOptions の列では名前を引くためだけ)。
  setOptions: (options: readonly GridSelectEditorOption[]) => void;
  // 確定 / 取り消し / 取得の関数を描いたときのものへ差し替えます(取得する列かどうかは作ったときに決まる)。
  setHandlers: (handlers: SearchSelectEditorHandlers) => void;
  // 描いた後に呼びます(loadOptions の最初の取得を始める)。戻り値で外す(取得の中断・待ちの取り消し)。React の StrictMode の
  //   付け直しのように、外した後にもう一度付けたら取り直します。
  attach: () => () => void;
};

const toErrorMessage = (reason: unknown): string => {
  if (reason instanceof Error) {
    return reason.message || reason.name;
  }
  return typeof reason === 'string' ? reason : String(reason);
};

export const createSearchSelectEditorController = (init: SearchSelectEditorInit): SearchSelectEditorController => {
  const { allowFreeText } = init;
  // 取得する列か(作ったときに決まる)。関数は setHandlers で最新のものへ差し替わる。
  const load = init.load !== undefined;
  let handlers: SearchSelectEditorHandlers = { onCommit: init.onCommit, onCancel: init.onCancel, load: init.load };
  const debounceMs = init.debounceMs ?? SELECT_SEARCH_DEBOUNCE_MS;
  const currentValue = String(init.value ?? '');
  let options = init.options;
  const labelOf = (value: string) => options.find((option) => option.value === value)?.label;
  // 打ち始めたか(打っていなければ、フォーカスが外れても確定しない・Enter は今の値のまま)。
  let edited = init.initialText !== undefined;
  const startText = init.initialText ?? labelOf(currentValue) ?? init.displayText ?? currentValue;
  // 今の一覧を作った寄せた文字(同じなら絞り直さない)。
  let query = edited ? foldSearchQuery(startText) : '';
  let requestToken = 0;
  let abort: AbortController | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let requestedText = edited ? startText.trim() : '';
  let attached = false;
  // 候補だけの列で、取り直している間に Enter / Tab を押した(結果が届いたら既定のハイライト = 1 件目か今の値で確定する。打ち直すか失敗したらやめる)。
  //   コードを打ってすぐ Enter を押す速い入力(バーコードリーダーなど)で、前の一覧の候補を確定しないため。
  let pendingCommit: { direction: EditorCommitDirection | undefined } | null = null;
  // 追加(実アプリの点検 S2-01 / S3-01): 確定を待っている間に打った文字(入力欄へ入れずに控え、確定して動いた先のセルの打ち始めに
  //   する)。これまでは同じ入力欄へ入り、待っていた確定が取り消されて、足した文字で当たった別の候補が確定していた。
  let typedAfter = '';
  const clearPending = () => {
    pendingCommit = null;
    typedAfter = '';
  };

  const defaultHighlight = (results: readonly SelectSearchResult[], folded: string): number => {
    if (results.length === 0) {
      return -1;
    }
    if (folded === '') {
      // 変更(実アプリの点検 S4-08): allowFreeText の列で打った文字を全部消したら、ハイライトしない(確定で空を書く)。
      if (allowFreeText && edited) {
        return -1;
      }
      const index = results.findIndex((result) => result.option.value === currentValue);
      if (index >= 0) {
        return index;
      }
      // 変更(レビュー): 打つ前(開いたまま)は、今の値が一覧に無ければハイライトしない(F2 → Enter で 1 件目へ書き換えない)。
      if (!edited) {
        return -1;
      }
    }
    return allowFreeText ? -1 : 0;
  };

  const initialResults = load ? [] : searchSelectOptions(options, query);
  const store = createValueStore<SearchSelectSnapshot>({
    text: startText,
    results: initialResults,
    highlight: defaultHighlight(initialResults, query),
    status: load ? 'loading' : 'ready',
    errorMessage: null,
    filtered: query !== '',
  });
  const patch = (next: Partial<SearchSelectSnapshot>) => {
    store.setSnapshot({ ...store.getSnapshot(), ...next });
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
        const results = markSelectSearchMatches(Array.isArray(loaded) ? loaded : [], folded);
        const highlight = defaultHighlight(results, folded);
        patch({ results, highlight, status: 'ready', errorMessage: null, filtered: folded !== '' });
        const waiting = pendingCommit;
        const forward = typedAfter;
        clearPending();
        const chosen = results[highlight];
        if (waiting !== null && chosen !== undefined) {
          if (forward === '') {
            handlers.onCommit(chosen.option.value, waiting.direction, chosen.option);
          } else {
            handlers.onCommit(chosen.option.value, waiting.direction, chosen.option, forward);
          }
        }
      },
      (reason: unknown) => {
        if (token !== requestToken || controller.signal.aborted) {
          return;
        }
        abort = null;
        clearPending();
        patch({ results: [], highlight: -1, status: 'error', errorMessage: toErrorMessage(reason), filtered: folded !== '' });
      },
    );
  };

  const requestedTextFor = (text: string) => (edited ? text.trim() : '');

  const applyQuery = (text: string) => {
    const folded = foldSearchQuery(text);
    if (folded === query && !(load && store.getSnapshot().status === 'error')) {
      // 変更(実アプリの点検 S4-08): allowFreeText の列で開いたときの文字を全部消したら(寄せた文字は開いたときと同じ空)、
      //   今の値の候補のハイライトを外します(確定で空を書く)。
      if (allowFreeText && folded === '' && store.getSnapshot().highlight >= 0) {
        patch({ highlight: -1 });
      }
      return;
    }
    query = folded;
    clearPending();
    if (load) {
      clearTimer();
      // 変更(レビュー): 取得中の前の文字の要求は、打ち直した時点で中断して番号を進めます(待っている間に届いた前の文字の応答で
      //   一覧とハイライトが入り、取得中の Enter が前の文字の候補を確定していた)。
      abort?.abort();
      abort = null;
      requestToken += 1;
      // 前の一覧は見せたまま、ハイライトは外します(前の一覧の候補を Enter で確定しない)。
      patch({ status: 'loading', errorMessage: null, highlight: -1 });
      timer = setTimeout(() => {
        timer = null;
        request(requestedTextFor(text));
      }, debounceMs);
      return;
    }
    const results = searchSelectOptions(options, folded);
    patch({ results, highlight: defaultHighlight(results, folded), filtered: folded !== '' });
  };

  // 打った文字の確定(allowFreeText)。打っていなければ今の値のまま(書かない)。名前と同じ文字はその候補を選んだのと同じ。
  const commitText = (direction: EditorCommitDirection | undefined): EditorCommitResult | void => {
    if (!edited) {
      return handlers.onCommit(init.value, direction);
    }
    const { text, results } = store.getSnapshot();
    const match =
      findSelectOptionByLabel(results.map((result) => result.option), text) ?? findSelectOptionByLabel(options, text);
    if (match) {
      return handlers.onCommit(match.value, direction, match);
    }
    return handlers.onCommit(text, direction);
  };

  const commit = (direction: EditorCommitDirection | undefined) => {
    const { results, highlight } = store.getSnapshot();
    const result = results[highlight];
    if (highlight >= 0 && result) {
      handlers.onCommit(result.option.value, direction, result.option);
      return;
    }
    // 変更(レビュー): 打っていなければ今の値のまま(書かずに確定の移動だけ。取得中でも待たない)。
    if (!edited) {
      handlers.onCommit(init.value, direction);
      return;
    }
    if (allowFreeText) {
      commitText(direction);
      return;
    }
    // 候補だけの列: 取り直している間なら、結果が届いたら既定のハイライト(打った文字があれば 1 件目)で確定します(待っている打った文字の要求はすぐ送る)。
    //   候補が無いときは何もしない(開いたまま)。
    if (load && store.getSnapshot().status === 'loading') {
      pendingCommit = { direction };
      if (timer !== null) {
        request(requestedTextFor(store.getSnapshot().text));
      }
    }
  };

  const move = (next: (current: number, count: number) => number) => {
    const { results, highlight, status } = store.getSnapshot();
    // 変更(実アプリの点検 S2-02): 取り直している間(前の一覧を薄く見せている間)はハイライトを動かしません(↓ で前の一覧の候補を
    //   ハイライトし、Enter で打った文字に合わない候補を確定していた)。
    if (results.length === 0 || (load && status === 'loading')) {
      return;
    }
    patch({ highlight: next(highlight, results.length) });
  };

  return {
    getSnapshot: store.getSnapshot,
    subscribe: store.subscribe,
    input: (text, composing) => {
      edited = true;
      if (text !== store.getSnapshot().text) {
        patch({ text });
      }
      if (!composing) {
        applyQuery(text);
      }
    },
    keyDown: (event, enterMove) => {
      const { key } = event;
      // 追加(実アプリの点検 S2-01 / S3-01): 取得中の Enter / Tab で確定を待っている間は、打った文字を控えて(確定して動いた先の
      //   セルの打ち始めにする)、確定・移動のキーを重ねません。Escape は取り消し、Backspace は控えた文字から消します(控えが
      //   無ければ入力欄の文字を消す = 打ち直しなので確定の待ちをやめる)。
      if (pendingCommit !== null) {
        if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
          event.preventDefault();
          typedAfter += key;
          return true;
        }
        if (key === 'Backspace' && typedAfter !== '') {
          event.preventDefault();
          typedAfter = typedAfter.slice(0, -1);
          return true;
        }
        if (
          key === 'Enter' ||
          key === 'Tab' ||
          key === 'ArrowDown' ||
          key === 'ArrowUp' ||
          key === 'PageDown' ||
          key === 'PageUp'
        ) {
          event.preventDefault();
          return true;
        }
      }
      if (key === 'ArrowDown') {
        event.preventDefault();
        move((current, count) => moveHighlight(current, 1, count));
        return true;
      }
      if (key === 'ArrowUp') {
        event.preventDefault();
        move((current, count) => (allowFreeText && current <= 0 ? -1 : moveHighlight(current, -1, count)));
        return true;
      }
      if (key === 'PageDown' || key === 'PageUp') {
        event.preventDefault();
        const step = key === 'PageDown' ? SELECT_PAGE_STEP : -SELECT_PAGE_STEP;
        move((current, count) => Math.min(Math.max((current < 0 ? 0 : current) + step, 0), count - 1));
        return true;
      }
      // 追加(実アプリの点検 S4-05 / S2-06 / S5-06): 候補だけの列で打った後に取得が失敗したら、Enter で取り直します(「再試行」の
      //   ボタンはフォーカスを持たないので、キーボードの道が打ち直しだけだった)。
      if (key === 'Enter' && load && !allowFreeText && edited && store.getSnapshot().status === 'error') {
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
      return false;
    },
    hover: (index) => {
      const { results, highlight, status } = store.getSnapshot();
      // 変更(実アプリの点検 S2-02): 取り直している間は前の一覧へハイライトを付けません(押して選ぶのはできる)。
      if (load && status === 'loading') {
        return;
      }
      if (index !== highlight && index >= 0 && index < results.length) {
        patch({ highlight: index });
      }
    },
    choose: (index) => {
      const result = store.getSnapshot().results[index];
      if (result) {
        handlers.onCommit(result.option.value, undefined, result.option);
      }
    },
    blur: () => {
      clearPending();
      if (allowFreeText && edited) {
        // 変更(レビュー): 検査で拒まれたら取り消し(フォーカスは外へ移っているので、開いたまま残さない。text エディタと同じ)。
        const result = commitText(undefined);
        if (result && result.status === 'rejected') {
          handlers.onCancel();
        }
        return;
      }
      handlers.onCancel();
    },
    retry: () => {
      if (load) {
        request(requestedText);
      }
    },
    flush: () => {
      clearPending();
      if (allowFreeText && edited) {
        commitText(undefined);
      }
    },
    setOptions: (next) => {
      if (next === options) {
        return;
      }
      // 変更(レビュー): 描き直しで同じ中身の配列が来ても絞り直さない(options を関数で書くと描くたびに新しい配列になり、↓ で
      //   選んだハイライトが 1 件目へ戻っていた)。中身が変わったときも、ハイライトしていた候補が残ればそこを保つ。
      const same = next.length === options.length && next.every((option, index) => option === options[index]);
      options = next;
      if (load || same) {
        return;
      }
      const { results: before, highlight } = store.getSnapshot();
      const kept = before[highlight]?.option.value;
      const results = searchSelectOptions(options, query);
      const keptIndex = kept === undefined ? -1 : results.findIndex((result) => result.option.value === kept);
      patch({ results, highlight: keptIndex >= 0 ? keptIndex : defaultHighlight(results, query) });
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
        clearPending();
        clearTimer();
        abort?.abort();
        abort = null;
        requestToken += 1;
      };
    },
  };
};