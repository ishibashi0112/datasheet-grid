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
};

export type NewRowController<T> = {
  update: (args: NewRowControllerArgs<T>) => void;
  // 入力行を足した行モデル(active でなければ base のまま)。描くたびに呼びます(最初の描画は update の前なので、出すかは
  //   引数で受ける)。
  wrapRowModel: (base: RowModel<T>, active: boolean) => RowModel<T>;
  // reducer の包みから: 範囲の選択を入力行の外へ寄せます。
  confineSelection: (state: GridUiState) => GridUiState;
  // 編集していない入力行の Escape。下書きを捨てたら true。
  discardAt: (cell: CellCoord) => boolean;
  dispose: () => void;
};

const isOnRow = (cell: CellCoord | null, row: number): boolean => cell !== null && cell.row === row;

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
  let focusRoot: HTMLElement | null = null;
  let focusCheck = 0;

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
      newRow: access(index),
    };
  };

  const confineSelection = (state: GridUiState): GridUiState =>
    wrappedIndex < 0 ? state : confineSelectionToDataRows(state, wrappedIndex + pendingAppend);

  const discardAt = (cell: CellCoord): boolean => {
    if (args === null || wrappedIndex < 0 || cell.row !== wrappedIndex) {
      return false;
    }
    return discard();
  };

  // フォーカスがグリッドの外へ出たら下書きを行にします。エディタの確定(blur)の後処理やポップアップ(グリッドの部品の要素)
  //   へ移っただけなら行にしません(次のフレームで、フォーカスがグリッドの中・グリッドの部品の中に無いときだけ)。
  const handleFocusOut = () => {
    if (!hasDraft()) {
      return;
    }
    cancelAnimationFrame(focusCheck);
    focusCheck = requestAnimationFrame(() => {
      const root = focusRoot;
      if (root === null || !root.isConnected || !hasDraft() || args === null) {
        return;
      }
      const active = getActiveElement(root);
      if (active !== null && (root.contains(active) || isGridPart(active))) {
        return;
      }
      const state = args.getUiState();
      if (state.editingCell !== null) {
        return;
      }
      commit();
    });
  };
  const attachFocus = (root: HTMLElement | null) => {
    if (root === focusRoot) {
      return;
    }
    focusRoot?.removeEventListener('focusout', handleFocusOut);
    focusRoot = root;
    root?.addEventListener('focusout', handleFocusOut);
  };

  const update = (next: NewRowControllerArgs<T>) => {
    args = next;
    attachFocus(next.active ? next.gridRootRef.current : null);
    if (!next.active) {
      confirmedIndex = -1;
      // 入力行を外したら下書きは捨てます(利用側には何も届かない)。
      if (next.getViewState().newRowDraft != null) {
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
    // アクティブセルが入力行から出た(編集もしていない)なら、下書きを行にします。
    const live = next.getUiState();
    if (hasDraft() && index >= 0 && !isOnRow(live.activeCell, index) && !isOnRow(live.editingCell, index)) {
      commit();
    }
  };

  return {
    update,
    wrapRowModel,
    confineSelection,
    discardAt,
    dispose: () => {
      cancelAnimationFrame(focusCheck);
      attachFocus(null);
      args = null;
    },
  };
};

// グリッドの部品の要素か(ポップアップ・メニュー・選択の一覧など。ルートの外へ描くもの)。
const isGridPart = (element: Element): boolean =>
  typeof element.closest === 'function' && element.closest('[class^="ssg-"], [class*=" ssg-"]') !== null;