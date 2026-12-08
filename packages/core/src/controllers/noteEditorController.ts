// 追加(1.18.0): セルのメモを書く小さな画面(メモの画面)の開閉・配置・キー操作のコントローラです(React 非依存)。
//   - open(target): セルの右に上をそろえて置き(右に収まらなければ左、下に収まらなければ上へずらす)、次のフレームで
//     入力欄へフォーカスを移します(文の終わりにカーソル)。
//   - 入力欄は利用側の部品に任せず、値は閉じるときに入力欄(inputRef)から読みます(打つたびに描き直さない・IME の変換を
//     妨げない)。
//   - Ctrl / ⌘ + Enter で保存して閉じる、Esc で書かずに閉じる(IME の変換中は見ない)。外を押した・グリッドの中がスクロールした・
//     別のグリッドのポップアップが開いた・グリッドが隠れたときは、書き換えていれば保存して閉じます(打った文を失わない)。
//     変更(1.18.0 の見直し): ページなどグリッドの外のスクロールでは閉じず、セルについていきます(長い文を打つ間にページを
//     動かしたとき・スマートフォンでキーボードが出てページが動いたときに閉じない。フィルター画面と同じ)。
//   - Tab はパネルの中を回ります(入力欄 → 保存 → 削除 → 閉じる)。
//   - 変更(1.18.0 の点検 MN6-01): 開いてから入力欄へフォーカスが移るまで(次のフレーム・後から読む部品の読み込み)の間に
//     グリッドで押したキーは、グリッドへ渡しません(`Shift+F2` の直後に打った文字でセルの編集が始まり、値を書き換えていた)。
//     打った文字(と Enter の改行・Backspace)は控えておき、入力欄へフォーカスを移したときに文の終わりへ足します。
//   - 閉じたらグリッドへフォーカスを戻します(グリッドの外を押して閉じたときは押した所に残す。右クリックメニューと同じ)。
//   - 書き込み(onCellNotesChange)はシェルの commit が行います(空の文はメモの削除)。
import type { CellCoord, GridRowKey } from '../model/gridTypes.unbound';
import { createValueStore } from '../logic/valueStore';
import {
  createPopoverWindowBindings,
  isInsideGridRoot,
  restoreGridFocus,
  type ReadonlyElementRef,
} from './popoverSupport';
import { getActiveElement } from '../utils/shadowDom';

export type NoteEditorTarget = {
  rowKey: GridRowKey;
  columnKey: string;
  // 開いたときのビュー行と列(画面に出す位置と、閉じた後の戻り先の手がかり)。
  cell: CellCoord;
  // 読むだけ(メモが readOnly・onCellNotesChange が無い表)。入力欄は読み取り専用で、保存と削除のボタンは出さない。
  readOnly: boolean;
  // 開いたときのメモの文(無ければ '')。同じ文のまま閉じたら何も書きません。
  original: string;
  // 見出しに添えるセルの番地(「B12」など)。読み上げの名前に使います。
  cellLabel: string;
};

export type NoteEditorLayout = {
  top: number;
  left: number;
  width: number;
  maxHeight?: number | undefined;
};

export type NoteEditorSnapshot = {
  target: NoteEditorTarget | null;
  layout: NoteEditorLayout | null;
};

export type NoteEditorCloseReason = 'save' | 'cancel' | 'delete' | 'outside';

export type NoteEditorControllerArgs = {
  gridRootRef: ReadonlyElementRef;
  // メモを書きます(text が空ならメモを消す)。同じ文のときは呼びません。
  commit: (target: NoteEditorTarget, text: string) => void;
};

export type NoteEditorController = {
  update: (args: NoteEditorControllerArgs) => void;
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => NoteEditorSnapshot;
  panelRef: { current: HTMLDivElement | null };
  inputRef: { current: HTMLTextAreaElement | null };
  // anchor = 置く基準のセルの要素(描かれていなければ null。そのときはグリッドの左上に置く)。
  open: (target: NoteEditorTarget, anchor: HTMLElement | null) => void;
  // 保存して閉じる(書き換えていれば commit)。
  save: () => void;
  // 書かずに閉じる。
  cancel: () => void;
  // メモを消して閉じる(読むだけのときは何もしない)。
  remove: () => void;
  isOpen: () => boolean;
  // 開く前(セルを見える所へ動かして描くのを待つ間)から、グリッドで押したキーを控えます(open で引き継ぎ、cancelHold でやめる)。
  holdKeys: () => void;
  cancelHold: () => void;
  // 画面の部品が描かれた(後から読む部品の読み込みが開いた後に終わったときも)。位置を測り直し、入力欄へフォーカスを移します。
  panelMounted: () => void;
  dispose: () => void;
};

export const NOTE_EDITOR_WIDTH = 260;
const VIEWPORT_MARGIN = 8;
const ANCHOR_GAP = 4;
// 実測前の見積もり(見出し + 入力欄 4 行 + ボタンの段)。
const ESTIMATED_HEIGHT = 190;

const isComposing = (event: KeyboardEvent): boolean => event.isComposing || event.keyCode === 229;

const FOCUSABLE_SELECTOR =
  'textarea, button:not(:disabled), input:not(:disabled), [tabindex]:not([tabindex="-1"])';

export const createNoteEditorController = (): NoteEditorController => {
  let args: NoteEditorControllerArgs | null = null;
  const store = createValueStore<NoteEditorSnapshot>({ target: null, layout: null });
  const panelRef: { current: HTMLDivElement | null } = { current: null };
  const inputRef: { current: HTMLTextAreaElement | null } = { current: null };
  let anchorRect: { top: number; right: number; left: number; bottom: number } | null = null;
  // 置く基準のセルの要素(描かれていなければ null = グリッドの左上)。スクロールと大きさの変化で測り直します。
  let anchorElement: HTMLElement | null = null;
  let focusFrame: number | null = null;
  // 入力欄へフォーカスが移る前にグリッドで打った文字(移したときに足す)。
  let pendingText = '';
  // 開く前にキーを控える間の window の keydown(capture)。
  let holdListener: ((event: KeyboardEvent) => void) | null = null;
  const releaseHold = () => {
    if (holdListener !== null) {
      window.removeEventListener('keydown', holdListener, true);
      holdListener = null;
    }
  };
  const cancelFocusFrame = () => {
    if (focusFrame !== null) {
      cancelAnimationFrame(focusFrame);
      focusFrame = null;
    }
  };

  const setLayout = (next: NoteEditorLayout | null) => {
    const current = store.getSnapshot();
    if (
      current.layout === next ||
      (current.layout !== null &&
        next !== null &&
        current.layout.top === next.top &&
        current.layout.left === next.left &&
        current.layout.width === next.width &&
        current.layout.maxHeight === next.maxHeight)
    ) {
      return;
    }
    store.setSnapshot({ ...current, layout: next });
  };

  const updateLayout = () => {
    if (anchorRect === null) {
      setLayout(null);
      return;
    }
    const panel = panelRef.current;
    const height = panel ? panel.scrollHeight + (panel.offsetHeight - panel.clientHeight) : ESTIMATED_HEIGHT;
    const viewportRight = window.innerWidth - VIEWPORT_MARGIN;
    const viewportBottom = window.innerHeight - VIEWPORT_MARGIN;
    // セルの右。右に収まらなければセルの左、どちらにも収まらなければ画面の中へ寄せます。
    let left = anchorRect.right + ANCHOR_GAP;
    if (left + NOTE_EDITOR_WIDTH > viewportRight) {
      const flipped = anchorRect.left - ANCHOR_GAP - NOTE_EDITOR_WIDTH;
      left = flipped >= VIEWPORT_MARGIN ? flipped : viewportRight - NOTE_EDITOR_WIDTH;
    }
    left = Math.max(VIEWPORT_MARGIN, left);
    // セルの上にそろえ、下にはみ出す分だけ上へずらします。
    let top = anchorRect.top;
    if (top + height > viewportBottom) {
      top = viewportBottom - height;
    }
    top = Math.max(VIEWPORT_MARGIN, top);
    const available = viewportBottom - top;
    const maxHeight = height > available ? Math.max(available, 0) : undefined;
    setLayout({ top, left, width: NOTE_EDITOR_WIDTH, maxHeight });
  };

  const readText = (): string | null => {
    const input = inputRef.current;
    return input === null ? null : input.value;
  };

  const closeWith = (reason: NoteEditorCloseReason, restoreFocus: boolean) => {
    const target = store.getSnapshot().target;
    if (target === null) {
      return;
    }
    // 先に読みます(閉じると入力欄が外れる)。
    const text = readText();
    cancelFocusFrame();
    bindings.detach();
    releaseHold();
    anchorRect = null;
    anchorElement = null;
    pendingText = '';
    store.setSnapshot({ target: null, layout: null });
    if (!target.readOnly && args !== null) {
      if (reason === 'delete') {
        if (target.original !== '') {
          args.commit(target, '');
        }
      } else if (reason !== 'cancel' && text !== null) {
        // 空白だけの文は「メモなし」と同じに扱います(消す)。
        const next = text.trim() === '' ? '' : text;
        if (next !== target.original) {
          args.commit(target, next);
        }
      }
    }
    if (restoreFocus && args !== null) {
      restoreGridFocus(args.gridRootRef);
    }
  };

  const save = () => closeWith('save', true);
  const cancel = () => closeWith('cancel', true);
  const remove = () => closeWith('delete', true);

  const trapTab = (event: KeyboardEvent, panel: HTMLElement) => {
    const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
      (element) => !element.hasAttribute('hidden'),
    );
    if (items.length === 0) {
      event.preventDefault();
      return;
    }
    const active = getActiveElement(panel);
    const index = active instanceof HTMLElement ? items.indexOf(active) : -1;
    const next = event.shiftKey
      ? index <= 0
        ? items.length - 1
        : index - 1
      : index < 0 || index >= items.length - 1
        ? 0
        : index + 1;
    event.preventDefault();
    items[next]?.focus();
  };

  const bindings = createPopoverWindowBindings({
    onResize: () => followAnchor(),
    // 入力欄の中のスクロールでは閉じません(長い文)。グリッドの中のスクロールでは閉じ、外のスクロールではセルについていきます。
    onScroll: (event) => {
      const target = event.target;
      if (target instanceof Node && panelRef.current?.contains(target) === true) {
        return;
      }
      if (target instanceof Node && args !== null && isInsideGridRoot(args.gridRootRef, target)) {
        closeWith('outside', false);
        return;
      }
      followAnchor();
    },
    isInside: (target) => panelRef.current?.contains(target) === true,
    // グリッドの中を押したときはグリッドへ、外を押したときは押した所にフォーカスを残します。
    onOutsidePointerDown: (target) =>
      closeWith('outside', args !== null && isInsideGridRoot(args.gridRootRef, target)),
    getGridRoot: () => args?.gridRootRef.current ?? null,
    onGridHidden: () => closeWith('outside', false),
    onOtherGridPopupOpen: () => closeWith('outside', false),
    onKeyDown: (event) => {
      if (isComposing(event)) {
        return;
      }
      // 部品がまだ描かれていない(後から読む部品の読み込み中)ときも、Esc と、グリッドで押したキーは扱います。
      const panel = panelRef.current;
      const eventTarget = event.target;
      const inside = panel !== null && eventTarget instanceof Node && panel.contains(eventTarget);
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        cancel();
        return;
      }
      if (!inside) {
        holdGridKey(event);
        return;
      }
      if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        event.stopPropagation();
        save();
        return;
      }
      if (event.key === 'Tab' && panel !== null) {
        trapTab(event, panel);
      }
    },
  });

  // 入力欄へフォーカスが移る前にグリッドで押したキー: グリッドへ渡さず、打った文字は控えます(移したときに足す)。
  //   修飾キーだけのキーはそのまま(Shift を押したままの文字のため)。グリッドの外で押したキーは見ません。
  const holdGridKey = (event: KeyboardEvent) => {
    const target = event.target;
    if (args === null || !(target instanceof Node) || !isInsideGridRoot(args.gridRootRef, target)) {
      return;
    }
    if (event.key === 'Shift' || event.key === 'Control' || event.key === 'Alt' || event.key === 'Meta') {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    if (event.key.length === 1) {
      pendingText += event.key;
    } else if (event.key === 'Enter') {
      pendingText += '\n';
    } else if (event.key === 'Backspace') {
      pendingText = pendingText.slice(0, -1);
    }
  };

  // 基準の位置を測ります(セルの要素が外れていれば・描かれていなければグリッドの左上)。
  const measureAnchor = () => {
    const rect = anchorElement !== null && anchorElement.isConnected ? anchorElement.getBoundingClientRect() : null;
    const rootRect = rect === null ? (args?.gridRootRef.current?.getBoundingClientRect() ?? null) : null;
    anchorRect =
      rect !== null
        ? { top: rect.top, right: rect.right, left: rect.left, bottom: rect.bottom }
        : rootRect !== null
          ? { top: rootRect.top, right: rootRect.left, left: rootRect.left, bottom: rootRect.top }
          : { top: VIEWPORT_MARGIN, right: VIEWPORT_MARGIN, left: VIEWPORT_MARGIN, bottom: VIEWPORT_MARGIN };
  };

  const followAnchor = () => {
    if (store.getSnapshot().target === null) {
      return;
    }
    measureAnchor();
    updateLayout();
  };

  const open = (target: NoteEditorTarget, anchor: HTMLElement | null) => {
    // 開いていれば、今のメモを保存してから開き直します(別のセルの Shift+F2 など)。
    if (store.getSnapshot().target !== null) {
      closeWith('outside', false);
    }
    anchorElement = anchor;
    measureAnchor();
    store.setSnapshot({ target, layout: null });
    updateLayout();
    // 開く前に控えたキーは引き継ぎます(ここからは bindings の onKeyDown が控える)。
    releaseHold();
    bindings.attach();
    cancelFocusFrame();
    focusFrame = requestAnimationFrame(() => {
      focusFrame = null;
      updateLayout();
      focusInput();
    });
  };

  // 入力欄へフォーカスを移し、文の最後に置きます(もう画面の中にフォーカスがあれば何もしない)。
  const focusInput = () => {
    const input = inputRef.current;
    const panel = panelRef.current;
    if (input === null || !input.isConnected) {
      return;
    }
    const active = panel !== null ? getActiveElement(panel) : null;
    if (active instanceof Node && panel?.contains(active) === true) {
      return;
    }
    input.focus({ preventScroll: true });
    const held = pendingText;
    pendingText = '';
    if (held !== '' && !input.readOnly) {
      input.value += held;
    }
    const end = input.value.length;
    try {
      input.setSelectionRange(end, end);
    } catch {
      // 読み取り専用の入力欄でも選べないブラウザがある(何もしない)。
    }
  };

  return {
    update: (next) => {
      args = next;
    },
    subscribe: store.subscribe,
    getSnapshot: store.getSnapshot,
    panelRef,
    inputRef,
    open,
    save,
    cancel,
    remove,
    isOpen: () => store.getSnapshot().target !== null,
    holdKeys: () => {
      releaseHold();
      if (store.getSnapshot().target === null) {
        pendingText = '';
      }
      const listener = (event: KeyboardEvent) => {
        if (!isComposing(event)) {
          holdGridKey(event);
        }
      };
      holdListener = listener;
      window.addEventListener('keydown', listener, true);
    },
    cancelHold: () => {
      releaseHold();
      if (store.getSnapshot().target === null) {
        pendingText = '';
      }
    },
    panelMounted: () => {
      if (store.getSnapshot().target === null) {
        return;
      }
      updateLayout();
      // 開いた直後のフレームの前に描かれたときは、そのフレームでフォーカスを移します(二重に動かさない)。
      if (focusFrame === null) {
        focusInput();
      }
    },
    dispose: () => {
      cancelFocusFrame();
      bindings.detach();
      releaseHold();
      anchorRect = null;
      anchorElement = null;
      pendingText = '';
    },
  };
};