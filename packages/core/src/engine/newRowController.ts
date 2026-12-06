// 追加(1.10.0 / 入力行): 入力行(newRow)のコントローラです(機能の部品。/lite の newRowFeature。無い構成ではエンジンが
//   代役を使い、行モデルに入力行を足しません)。
//   - 入力行は最後のビュー行(wrapRowModel が行モデルに 1 行足す)。getRow は undefined で、データの行としては数えません。
//   - 下書きは store の view スライス newRowDraft に置きます(描き直しのため)。base = createRow で作った行(入力行で初めて
//     編集を始めたときに 1 回だけ作り、何も書かずに閉じても使い回す)、draft = 値を書いた後の行(あれば「下書き」)。
//   - 下書きを行にする時(rows の末尾へ足して onRowsChange 1 回 = 元に戻すも 1 回):
//     アクティブセルがほかの行へ移った(update で見る)・下書きの行のエディタを Enter / 最後の列の Tab で確定した
//     (editController が commit を呼ぶ)・フォーカスがグリッドの外へ出た(ルートの focusout)。
//   - 編集していない入力行の Escape は下書きを捨てます(base は残す)。
//   - 入力行の番号(= データの行の数)が変わったとき、編集していない入力行にいたアクティブセルは新しい入力行へ付いていきます
//     (外から行が増えた・減った)。グリッドが足した行(下書きを行にした・入力行から貼った)のときは付いていきません。
import { gridActions, type GridUiAction } from '../model/gridActions';
import type { GridNewRowDraft, GridViewState, GridViewStatePatch } from '../model/gridStore';
import type { CellCoord, GridRowKey, GridUiState, NewRowAccess, RowModel } from '../model/gridTypes.unbound';
import { confineSelectionToDataRows, NEW_ROW_KEY } from '../logic/newRow';
import { getActiveElement } from '../utils/shadowDom';
import { GRID_POPUP_SELECTOR } from '../controllers/escapeClaimController';
import { isScrolledToBottom } from '../utils/scrollBottom';
import { isSameMultiSelectValue } from '../logic/multiSelect';

export type NewRowControllerArgs<T> = {
  // 入力行を出す条件がそろっているか(clientSide・onRowsChange・createRow・rowKeyGetter・readOnly でない・機能がある)。
  active: boolean;
  rows: readonly T[];
  createRow: (() => T) | undefined;
  // 入力行の行の getRowKey(利用側の rowKeyGetter。index は rows の長さ = 行になったときの位置)。
  rowKeyGetter: ((row: T, index: number) => GridRowKey) | undefined;
  // 行を足す口(履歴の包みを通した onRowsChange)。
  handleRowsChange: ((nextRows: T[]) => void) | undefined;
  getUiState: () => GridUiState;
  dispatch: (action: GridUiAction) => void;
  getViewState: () => GridViewState;
  setViewState: (patch: GridViewStatePatch) => void;
  gridRootRef: { readonly current: HTMLElement | null };
  // 追加(1.10.0 の実アプリの点検 E1-05): 縦にスクロールする要素(外を押して行にしたとき、末尾にいたら末尾に留める)。
  scrollContainerRef?: { readonly current: HTMLElement | null } | undefined;
};

export type NewRowController<T> = {
  update: (args: NewRowControllerArgs<T>) => void;
  // 入力行を足した行モデル(active でなければ base のまま)。描くたびに呼びます(最初の描画は update の前なので、出すかは
  //   引数で受ける)。
  wrapRowModel: (base: RowModel<T>, active: boolean) => RowModel<T>;
  // reducer の包みから: 範囲の選択を入力行の外へ寄せます。treeToggle は木の開閉の後(afterRows = 開閉の後の表示の行の数、
  //   previous = 開閉の前の状態)。
  confineSelection: (
    state: GridUiState,
    treeToggle?: { afterRows: number; previous: GridUiState } | undefined,
  ) => GridUiState;
  // 編集していない入力行の Escape。下書きを捨てたら true。
  discardAt: (cell: CellCoord) => boolean;
  // 追加(1.10.0 の別視点のレビュー RA-6): 元に戻す / やり直すの前に、下書きがあれば行にします(履歴の beforeRestore)。
  //   下書きを打ったのが最後の操作なので、元に戻すでまずその行が消え、やり直すで戻ります(下書きのまま元に戻すと、元に戻した後に
  //   アクティブセルが入力行から出て下書きが行になり、やり直しの履歴が消えていた)。行にしたら true。
  commitDraft: () => boolean;
  // 追加(1.10.0 の実アプリの点検 E4-03): 編集していない入力行の最後の列の Tab。下書きがあれば行にして、次の入力行の firstCol の
  //   列へ移ります(親が描いた後に付いていく)。行にしたら true。
  commitFromLastColumn: (cell: CellCoord, firstCol: number) => boolean;
  // 追加(1.10.0 の実アプリの点検 E2-03 / E3-06): 下書きが前に知らせたものから変わっていれば newRow.onDraftChange を呼びます
  //   (描いた後 = React 版は passive の effect、Solid 版は effect から毎回呼ぶ)。
  notifyDraft: (onDraftChange: ((draft: T | null) => void) | undefined) => void;
  dispose: () => void;
};

// 外を押して行にした後、末尾に留めるために合わせ直すフレームの数(1.10.0 の実アプリの点検 E1-05)。
const BOTTOM_FRAMES = 4;

const isOnRow = (cell: CellCoord | null, row: number): boolean => cell !== null && cell.row === row;

// 変更(1.11.0 / 複数選択): 何も選んでいない複数選択の値([])も空。
const isBlank = (value: unknown): boolean =>
  value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0);
// 下書きが createRow の行と同じか(上の段の項目を比べる。空 = null / undefined / '' / [] は同じに扱う。Delete は列により null を書く)。
// 変更(1.11.0 / 複数選択): 中身の同じ配列(createRow の [] と、選んで外した後の [] など)も同じに扱います。
const isSameAsBase = <T,>(base: T, next: T): boolean => {
  if (Object.is(base, next)) {
    return true;
  }
  if (typeof base !== 'object' || base === null || typeof next !== 'object' || next === null) {
    return false;
  }
  const a = base as Record<string, unknown>;
  const b = next as Record<string, unknown>;
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (
      !Object.is(a[key], b[key]) &&
      !(isBlank(a[key]) && isBlank(b[key])) &&
      !(Array.isArray(a[key]) && Array.isArray(b[key]) && isSameMultiSelectValue(a[key], b[key]))
    ) {
      return false;
    }
  }
  return true;
};

export const createNewRowController = <T,>(): NewRowController<T> => {
  let args: NewRowControllerArgs<T> | null = null;
  // 最後に包んだ行モデルの入力行の番号(-1 = 出していない)と、そのときのデータの行の数。
  let wrappedIndex = -1;
  // update で確かめた入力行の番号(付いていく判定に使う)。
  let confirmedIndex = -1;
  // グリッドが末尾へ足した行の数(親が描き直すまで、範囲の選択はその先まで許す)と、足したときのデータの行の数。
  let pendingAppend = 0;
  let appendFromCount = -1;
  // グリッドが足したので、次に番号が変わっても付いていかない。
  let skipFollow = false;
  // 足したときの rows(親がほかの rows を描いたら、足した行の控えを捨てる。RA-9)。
  let appendRows: readonly T[] | null = null;
  let focusRoot: HTMLElement | null = null;
  let focusCheck = 0;
  // 追加(1.10.0 の実アプリの点検 E1-05): 外を押して行にしたときに末尾にいたら、親が描いた後も末尾に留める(行が増えた分だけ
  //   入力行が下へずれ、合計行の裏や表の下端の外へ隠れていた)。足したときの rows(これと違う rows を描いたら末尾へ)。
  let stickRows: readonly T[] | null = null;
  let bottomCheck = 0;

  const readDraft = (): GridNewRowDraft | null => args?.getViewState().newRowDraft ?? null;
  const writeDraft = (next: GridNewRowDraft | null) => {
    args?.setViewState({ newRowDraft: next });
  };

  const peekRow = (): T | undefined => {
    const state = readDraft();
    return (state?.draft ?? state?.base) as T | undefined;
  };
  const ensureRow = (): T | undefined => {
    const existing = peekRow();
    if (existing !== undefined || args === null || !args.active || args.createRow === undefined) {
      return existing;
    }
    const base = args.createRow();
    writeDraft({ base, draft: undefined });
    return base;
  };
  const hasDraft = (): boolean => readDraft()?.draft !== undefined;
  const writeRow = (next: T) => {
    const state = readDraft();
    // 変更(1.10.0 の実アプリの点検 E2-07 / E3-04): 値をすべて消して createRow の行に戻ったら、空の入力行に戻します(下書きのまま
    //   残り、ほかの行へ移ると空の行が足されていた)。
    if (state?.base !== undefined && isSameAsBase(state.base as T, next)) {
      writeDraft({ base: state.base, draft: undefined });
      return;
    }
    writeDraft({ base: state?.base ?? next, draft: next });
  };
  const noteAppended = (count: number) => {
    if (count <= 0) {
      return;
    }
    if (pendingAppend === 0) {
      appendFromCount = wrappedIndex;
    }
    pendingAppend += count;
    skipFollow = true;
    appendRows = args?.rows ?? null;
  };
  // 変更(1.10.0 の別視点のレビュー RA-9): 親が rows を描き直したら(足した行を採った・採らなかった・元に戻した)、足した行の
  //   控えを捨てます(採らなかったときに、範囲の選択が入力行まで広がり、次に行が増えたときにアクティブセルが付いていかなかった)。
  const settleAppend = (rows: readonly T[]) => {
    if (appendRows !== null && rows !== appendRows) {
      pendingAppend = 0;
      appendFromCount = -1;
      skipFollow = false;
      appendRows = null;
    }
  };
  const commit = (): boolean => {
    const current = args;
    const draft = readDraft()?.draft as T | undefined;
    if (current === null || draft === undefined || current.handleRowsChange === undefined) {
      return false;
    }
    writeDraft(null);
    noteAppended(1);
    current.handleRowsChange([...current.rows, draft]);
    return true;
  };
  const takeRow = (): T | undefined => {
    const row = peekRow();
    if (row !== undefined) {
      writeDraft(null);
    }
    return row;
  };
  const discard = (): boolean => {
    const state = readDraft();
    if (state === null || state.draft === undefined) {
      return false;
    }
    writeDraft({ base: state.base, draft: undefined });
    return true;
  };

  const access = (index: number): NewRowAccess<T> => ({
    index,
    peekRow,
    ensureRow,
    hasDraft,
    writeRow,
    commit,
    takeRow,
    noteAppended,
  });

  const wrapRowModel = (base: RowModel<T>, active: boolean): RowModel<T> => {
    if (!active) {
      wrappedIndex = -1;
      return base;
    }
    const index = base.getRowCount();
    if (pendingAppend > 0 && index !== appendFromCount) {
      pendingAppend = 0;
      appendFromCount = -1;
    }
    wrappedIndex = index;
    return {
      getRowCount: () => index + 1,
      getRow: (viewIndex) => (viewIndex === index ? (undefined as unknown as T) : base.getRow(viewIndex)),
      getSourceIndex: (viewIndex) =>
        viewIndex === index ? (undefined as unknown as number) : base.getSourceIndex(viewIndex),
      getRowKey: (viewIndex) => {
        if (viewIndex !== index) {
          return base.getRowKey(viewIndex);
        }
        const row = peekRow();
        const key = row !== undefined ? args?.rowKeyGetter?.(row, args.rows.length) : undefined;
        return key ?? NEW_ROW_KEY;
      },
      getGroupRow: base.getGroupRow,
      getLabelRow: base.getLabelRow,
      getTreeRow: base.getTreeRow,
      getRemovedRow: base.getRemovedRow,
      // 追加(1.15.0 / ページ送り): ページの先頭の行の通し番号をそのまま。
      pageStart: base.pageStart,
      pageHasMore: base.pageHasMore,
      newRow: access(index),
    };
  };

  const confineSelection = (
    state: GridUiState,
    treeToggle?: { afterRows: number; previous: GridUiState } | undefined,
  ): GridUiState => {
    if (wrappedIndex < 0) {
      return state;
    }
    if (!treeToggle) {
      return confineSelectionToDataRows(state, wrappedIndex + pendingAppend);
    }
    // 追加(1.14.0 の実アプリの点検 AT3-04): 木の開閉の後は、入力行の位置を開閉の後の表示の行の数で決めます(これまでは開閉の前の
    //   位置で寄せ、すべて開くと選んでいた行が入力行へ飛んでいた)。開閉の前に入力行にいたら、開閉の後も入力行に(付け替えは表示の
    //   行だけを見るので、最後の行へ寄せて下書きを行にしていた)。
    const entry = treeToggle.afterRows + pendingAppend;
    const before = treeToggle.previous.activeCell;
    if (before !== null && before.row >= wrappedIndex + pendingAppend) {
      const cell = { row: entry, col: before.col };
      return { ...state, activeCell: cell, selection: { type: 'cell', range: { start: cell, end: cell } } };
    }
    return confineSelectionToDataRows(state, entry);
  };

  let notifiedDraft: unknown = null;
  const notifyDraft = (onDraftChange: ((draft: T | null) => void) | undefined) => {
    const draft = readDraft()?.draft ?? null;
    if (Object.is(draft, notifiedDraft)) {
      return;
    }
    notifiedDraft = draft;
    onDraftChange?.(draft as T | null);
  };

  const commitDraft = (): boolean => {
    if (args === null || !args.active || !hasDraft()) {
      return false;
    }
    return commit();
  };

  const commitFromLastColumn = (cell: CellCoord, firstCol: number): boolean => {
    const current = args;
    if (current === null || wrappedIndex < 0 || cell.row !== wrappedIndex || !hasDraft() || !commit()) {
      return false;
    }
    // 足した行の後の入力行へ付いていきます(Enter / エディタの Tab と同じ。commit は付いていかない印を付けるので外す)。
    skipFollow = false;
    const target = { row: wrappedIndex, col: firstCol >= 0 ? firstCol : cell.col };
    current.dispatch(gridActions.startSelection(target));
    current.dispatch(gridActions.endSelection());
    current.dispatch(gridActions.activateCell(target));
    return true;
  };

  const discardAt = (cell: CellCoord): boolean => {
    if (args === null || wrappedIndex < 0 || cell.row !== wrappedIndex) {
      return false;
    }
    return discard();
  };

  // フォーカスがグリッドの外へ出たら下書きを行にします。エディタの確定(blur)の後処理やポップアップ(グリッドの部品の要素)
  //   へ移っただけなら行にしません(フォーカスがグリッドの中・グリッドの部品の中に無いときだけ)。
  const commitIfFocusLeft = () => {
    const root = focusRoot;
    if (root === null || !root.isConnected || !hasDraft() || args === null) {
      return;
    }
    const active = getActiveElement(root);
    if (active !== null && (root.contains(active) || isGridPart(active))) {
      return;
    }
    // 変更(1.10.0 の実アプリの点検 E4-10): グリッドのポップアップ(列メニュー・フィルターなど)が開いている間は行にしません
    //   (Alt+↓ の列メニューは、開く途中でフォーカスがどこにも無い間があり、開くだけで下書きが行になっていた)。
    if (root.ownerDocument.querySelector(GRID_POPUP_SELECTOR) !== null) {
      return;
    }
    if (args.getUiState().editingCell !== null) {
      return;
    }
    const scroller = args.scrollContainerRef?.current ?? null;
    const rowsBefore = args.rows;
    // 行にする前に印を付けます(Solid 版は onRowsChange の中で親が rows を変えると、その場で update が走るため)。
    stickRows = scroller !== null && isScrolledToBottom(scroller) ? rowsBefore : null;
    if (!commit() && stickRows === rowsBefore) {
      stickRows = null;
    }
  };
  // 親が足した行を描いたら、末尾へ戻します(押した所の中身を動かさないよう、外を押して行にしたときだけ)。
  const keepBottom = (next: NewRowControllerArgs<T>) => {
    if (stickRows === null || next.rows === stickRows) {
      return;
    }
    stickRows = null;
    const scroller = next.scrollContainerRef?.current ?? null;
    if (scroller === null) {
      return;
    }
    // Solid 版は描いた高さが DOM に入る前に呼ばれることがある(Firefox では 1 フレームより遅れることもあった)ので、
    //   この後の数フレームも合わせます。合わせた位置より上へ動いていたら(人がスクロールした)やめます。
    let frames = 0;
    let lastTop = -1;
    const toBottom = () => {
      if (lastTop >= 0 && scroller.scrollTop < lastTop - 1) {
        return;
      }
      scroller.scrollTop = scroller.scrollHeight - scroller.clientHeight;
      lastTop = scroller.scrollTop;
      frames += 1;
      if (frames < BOTTOM_FRAMES) {
        bottomCheck = requestAnimationFrame(toBottom);
      }
    };
    cancelAnimationFrame(bottomCheck);
    toBottom();
  };
  // 変更(1.10.0 の別視点のレビュー RA-2): 下書きがまだ無くても次のフレームで確かめます。React 版はエディタの確定(onBlur)が
  //   React の根の要素の focusout で走り、グリッドのルートの focusout より後なので、最初の値を打ってすぐ外を押したときは、
  //   ここではまだ下書きがありません(先に hasDraft で抜けると行にならなかった)。
  const handleFocusOut = () => {
    cancelAnimationFrame(focusCheck);
    focusCheck = requestAnimationFrame(commitIfFocusLeft);
  };
  // 追加(1.10.0 の別視点のレビュー RA-2): グリッドの外を押したときは、離した時点(click より前)で行にします。「保存」の
  //   ボタンの click で getChanges() を読む・readOnly に切り替えるときに、下書きの行が入っている(次のフレームを待つと
  //   click の後になり、保存に入らない・readOnly で捨てられる)。押した時点ではエディタの確定(blur)がまだなので、離した時。
  let outsidePress = false;
  const handlePointerDown = (event: PointerEvent) => {
    const root = focusRoot;
    if (root === null) {
      return;
    }
    const path = event.composedPath();
    outsidePress = !path.includes(root) && !path.some((node) => node instanceof Element && isGridPart(node));
  };
  const handlePointerUp = () => {
    if (!outsidePress) {
      return;
    }
    outsidePress = false;
    commitIfFocusLeft();
  };
  let pressDocument: Document | null = null;
  const attachFocus = (root: HTMLElement | null) => {
    if (root === focusRoot) {
      return;
    }
    focusRoot?.removeEventListener('focusout', handleFocusOut);
    pressDocument?.removeEventListener('pointerdown', handlePointerDown, true);
    pressDocument?.removeEventListener('pointerup', handlePointerUp, true);
    focusRoot = root;
    pressDocument = root?.ownerDocument ?? null;
    outsidePress = false;
    root?.addEventListener('focusout', handleFocusOut);
    pressDocument?.addEventListener('pointerdown', handlePointerDown, true);
    pressDocument?.addEventListener('pointerup', handlePointerUp, true);
  };

  const update = (next: NewRowControllerArgs<T>) => {
    args = next;
    attachFocus(next.active ? next.gridRootRef.current : null);
    if (!next.active) {
      confirmedIndex = -1;
      stickRows = null;
      settleAppend(next.rows);
      // 変更(1.10.0 の別視点のレビュー RB-3): 入力行が効かなくなったら(readOnly に切り替えた・createRow を外したなど)、
      //   下書きは行にします(保存の間だけ readOnly にする書き方で、打った値が黙って捨てられていた)。行を足す口が無いときだけ
      //   捨てます。
      if (hasDraft() && next.handleRowsChange !== undefined) {
        commit();
      } else if (next.getViewState().newRowDraft != null) {
        next.setViewState({ newRowDraft: null });
      }
      return;
    }
    const index = wrappedIndex;
    const previous = confirmedIndex;
    confirmedIndex = index;
    const state = next.getUiState();
    if (previous >= 0 && index >= 0 && index !== previous) {
      const followed = skipFollow;
      skipFollow = false;
      // 編集していない入力行にいたアクティブセルは、新しい入力行へ付いていきます(編集中は editController が行のキーで付いていく)。
      if (!followed && state.editingCell === null && isOnRow(state.activeCell, previous) && state.activeCell !== null) {
        const cell = { row: index, col: state.activeCell.col };
        next.dispatch(gridActions.startSelection(cell));
        next.dispatch(gridActions.endSelection());
        next.dispatch(gridActions.activateCell(cell));
      }
    }
    settleAppend(next.rows);
    keepBottom(next);
    // アクティブセルが入力行から出た(編集もしていない)なら、下書きを行にします。
    const live = next.getUiState();
    if (hasDraft() && index >= 0 && !isOnRow(live.activeCell, index) && !isOnRow(live.editingCell, index)) {
      commit();
    } else if (hasDraft() && index < 0 && live.editingCell === null) {
      // 追加(1.15.0 / ページ送り): 入力行を出していない(最後のページでない・行の無い読み込み中)のに下書きが残っていれば行にします
      //   (下書きのまま別のページへ替えた)。
      commit();
    }
  };

  return {
    update,
    wrapRowModel,
    confineSelection,
    discardAt,
    commitDraft,
    commitFromLastColumn,
    notifyDraft,
    dispose: () => {
      cancelAnimationFrame(focusCheck);
      cancelAnimationFrame(bottomCheck);
      attachFocus(null);
      args = null;
    },
  };
};

// グリッドのポップアップの要素か(メニュー・列のフィルター・ツールパネル・選択の一覧。表の外へ描くもの)。
// 変更(1.10.0 の別視点のレビュー RB-4): `ssg-` のクラスの要素すべてではなく、ポップアップだけにします(上部 / 下部のバー・
//   ほかのグリッド・グローバルフィルターの入力欄へ移ったときに、下書きが行にならなかった)。
const isGridPart = (element: Element): boolean =>
  typeof element.closest === 'function' && element.closest(GRID_POPUP_SELECTOR) !== null;