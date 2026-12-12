// 追加(1.16.0 / セルの結合): 結合の表を描く・操作する所へ渡すコントローラです(機能 cellSpan。React 非依存)。
//   - resolve: 描くときの結合の表(logic/cellSpans)。入力(行モデル・見えている列の並び・展開行を開いている行・木の列・止めるか)が
//     同じなら同じ表を返します。colSpan の答えの控えは colSpan の関数・列の key・行のオブジェクトで持ち越します。
//   - update: 描いた(コミットした)表を受けます。エンジンの reducer の包み(followState)・キー・書き込みはこの表を読みます。
//   - followState: 範囲の選択を結合を含むように広げ、アクティブセルと編集するセルを結合の左上へ寄せます。キーで結合に入ったときは
//     入ったセルを覚え(entryFor)、横へ出るときはその行、縦へ出るときはその列から動きます(Excel と同じ)。広げた範囲の起点は
//     広げる前の起点を覚え(rawStart)、Shift+矢印で範囲を変えるときは広げる前の起点から広げ直します(起点がずれていかない)。
//   - reconcileWrites: グリッドの書き込み(編集の確定・チェックボックス・貼り付け・切り取り・Delete・置換)の後の行に、結合の決まり
//     を当てます。縦の結合の左上を書いたら結合したすべての行へ同じ値(その行のセルが編集できて、検査で拒まれないときだけ)、隠れた
//     セル(縦の結合の 2 行目以降・横の結合の右の列)へ来た値は捨てます(前の値へ戻す)。onRowsChange は呼び出し側が 1 回だけ
//     呼ぶので、元に戻すも 1 回です。
import type { CellCoord, GridColumn, GridRowKey, GridUiState, RowModel, SpreadsheetGridProps } from '../model/gridTypes.unbound';
import type { CellRange } from '../model/gridTypes.core';
import { gridActions, type GridUiAction } from '../model/gridActions';
import {
  createCellSpanIndex,
  createColSpanCache,
  expandCellRangeBySpans,
  hasCellSpanColumns,
  INERT_CELL_SPAN_INDEX,
  isSameSpanValue,
  type CellSpanIndex,
  type CellSpanRect,
} from '../logic/cellSpans';
import { createCellWriteDraft, getCellValue, isViewCellEditable, writeCellValue, type CellWriteDraft } from '../utils/permissions';
import { decideCellWrite, type ValidationLocaleText } from '../logic/validation';

// 追加(1.16.0 の別視点のレビュー): 縦の結合のほかの行へ書くときの決まり(その行のセルが編集できるか・検査)。
export type CellSpanWriteGuard<T> = Pick<SpreadsheetGridProps<T>, 'readOnly' | 'canEditCell'> & {
  validationTexts?: ValidationLocaleText | undefined;
};

export type CellSpanResolveInputs<T> = {
  // 結合を効かせるか(serverSide・行ドラッグの間・読み込み中の骨組みの行では false)。
  enabled: boolean;
  rowModel: RowModel<T>;
  // 見えている列(左固定 → 中央 → 右固定の並び)。
  columns: readonly GridColumn<T>[];
  // 展開行を開いている行(表示の行の番号。縦のレイアウトの detailExtras)。展開行が無ければ null。
  detailOpenRows?: readonly { index: number }[] | null | undefined;
  // ツリーデータの木の列の key(木の列は結合しない)。
  treeColumnKey?: string | undefined;
};

export type CellSpanController<T> = {
  resolve: (inputs: CellSpanResolveInputs<T>) => CellSpanIndex;
  // 全部の行の行モデル(ページ送りの前)の結合の表(検索の当たりを数える・エクスポート)。ページ送りのときは 1 ページの行の数で切る。
  //   expandedDetailRowKeys は展開行を開いている行のキー(検索。開いた行の下で切る = 画面と同じ)。
  resolveFull: (
    rowModel: RowModel<T>,
    pageSize: number | null,
    expandedDetailRowKeys?: ReadonlySet<GridRowKey> | null | undefined,
  ) => CellSpanIndex;
  // 変更(1.16.0 の実アプリの点検 CS6-01): dispatch があれば、表が替わったときに寄せ直しの action(followCellSpans)を送ります
  //   (値を書き換えて結合が変わり、アクティブセルが結合に隠れたセルに残っていた)。
  update: (args: { index: CellSpanIndex; dispatch?: ((action: GridUiAction) => void) | undefined }) => void;
  current: () => CellSpanIndex;
  followState: (previous: GridUiState, next: GridUiState) => GridUiState;
  // 追加(1.16.0 の実アプリの点検 CS6-01): 今の表で、結合に隠れたアクティブセルを左上へ・範囲の選択を結合を含むように寄せ直した
  //   state(変わらなければ同じ state)。編集中のセルは動かしません。
  refollow: (state: GridUiState) => GridUiState;
  // キーで結合に入ったときの入ったセル(anchor がその結合の左上のときだけ)。
  entryFor: (anchor: CellCoord) => CellCoord | null;
  // 変更(1.16.0 の実アプリの点検 CS6-01): 決まりを当てた結果が前の行とすべて同じなら prevRows そのものを返します(呼び出し側は
  //   onRowsChange を呼ばない)。
  reconcileWrites: (prevRows: readonly T[], nextRows: T[], guard?: CellSpanWriteGuard<T>) => T[];
  // 追加(1.16.0 の実アプリの点検 CS3-01): run の中の書き込み(reconcileWrites)で、縦の結合のほかの行へ写すのを area(ビュー行と
  //   見えている列の番号の範囲)の中の行だけにします。貼り付けが下の別の結合の左上の行まで届いたとき、範囲の外の行(貼っていない行)
  //   まで書き換えないため(結合は範囲の境で分かれる)。area が null なら今までどおり。
  scopeWrites: <R,>(area: CellSpanRect | null, run: () => R) => R;
  // 範囲の起点(selection.range.start)を広げる前の起点へ(広げていなければそのまま)。Shift+矢印の起点に使います。
  rawStart: (start: CellCoord) => CellCoord;
  // 追加(1.16.0 の実アプリの点検 CS1-03): 範囲の終わり(selection.range.end)を広げる前の終わりへ。Shift+矢印で動かす側に使います。
  rawEnd: (end: CellCoord) => CellCoord;
  // 開発時の警告(結合を書いた列があるのに効かない書き方)。serverSide(dataSource)では結ばない。
  // 変更(1.16.0 の実アプリの点検 CS3-04): ツリーデータの木の列(treeColumnKey)に書いた spanRows / colSpan も(木の列は結ばない)。
  warnings: (inputs: {
    isServerSide: boolean;
    columns: readonly GridColumn<T>[];
    treeColumnKey?: string | undefined;
  }) => { id: string; message: string }[];
  dispose: () => void;
};

const sameCell = (left: CellCoord | null, right: CellCoord | null): boolean =>
  left === right || (left !== null && right !== null && left.row === right.row && left.col === right.col);

// 追加(1.16.0 の実アプリの点検 CS6-01): 行の値がすべて同じか(浅く。自分のキーを Object.is で)。
const isShallowSameRow = (left: unknown, right: unknown): boolean => {
  if (left === right) {
    return true;
  }
  if (typeof left !== 'object' || typeof right !== 'object' || left === null || right === null) {
    return false;
  }
  const leftKeys = Object.keys(left);
  if (leftKeys.length !== Object.keys(right).length) {
    return false;
  }
  return leftKeys.every(
    (key) =>
      Object.prototype.hasOwnProperty.call(right, key) &&
      Object.is((left as Record<string, unknown>)[key], (right as Record<string, unknown>)[key]),
  );
};

// state の値がすべて同じか(浅く)。結合の左上へ寄せた結果、前と同じになった操作は前の state を返して通知しない。
const isShallowSameState = (left: GridUiState, right: GridUiState): boolean => {
  const leftKeys = Object.keys(left) as (keyof GridUiState)[];
  if (leftKeys.length !== Object.keys(right).length) {
    return false;
  }
  return leftKeys.every((key) => left[key] === right[key]);
};

export const createCellSpanController = <T,>(): CellSpanController<T> => {
  let committed: CellSpanIndex = INERT_CELL_SPAN_INDEX;
  let committedInputs: CellSpanResolveInputs<T> | null = null;
  let entry: { cell: CellCoord; anchor: CellCoord } | null = null;
  // 追加(1.16.0 の実アプリの点検 CS3-01): 書き込みの範囲(scopeWrites の間だけ)。
  let writeScope: CellSpanRect | null = null;
  // colSpan の答えの控え(colSpan の関数 → 列の key → 行のオブジェクト。関数が替われば聞き直す)。
  const colSpanCache = createColSpanCache();
  // 広げた範囲の起点 → 広げる前の起点(followState。reducer が起点のオブジェクトをそのまま持ち越したときだけ当たる)。
  const rawStarts = new WeakMap<CellCoord, CellCoord>();
  // 追加(1.16.0 の実アプリの点検 CS1-03): 広げた範囲の終わり → 広げる前の終わり(Shift+矢印で動かす側)。
  const rawEnds = new WeakMap<CellCoord, CellCoord>();
  // 追加(1.16.0 の実アプリの点検 CS1-02): 寄せ直す前の表(update で表が替わったときの前の表。refollow が読んで消す)。
  let followBase: CellSpanIndex | null = null;

  let lastInputs: CellSpanResolveInputs<T> | null = null;
  let lastIndex: CellSpanIndex = INERT_CELL_SPAN_INDEX;
  const indexInputs = new WeakMap<CellSpanIndex, CellSpanResolveInputs<T>>();
  const resolve = (inputs: CellSpanResolveInputs<T>): CellSpanIndex => {
    if (
      lastInputs !== null &&
      lastInputs.enabled === inputs.enabled &&
      lastInputs.rowModel === inputs.rowModel &&
      lastInputs.columns === inputs.columns &&
      lastInputs.detailOpenRows === inputs.detailOpenRows &&
      lastInputs.treeColumnKey === inputs.treeColumnKey
    ) {
      return lastIndex;
    }
    lastInputs = inputs;
    if (!inputs.enabled || !hasCellSpanColumns(inputs.columns)) {
      lastIndex = INERT_CELL_SPAN_INDEX;
      return lastIndex;
    }
    const detailOpenRows =
      inputs.detailOpenRows && inputs.detailOpenRows.length > 0
        ? new Set(inputs.detailOpenRows.map((extra) => extra.index))
        : null;
    lastIndex = createCellSpanIndex({
      rowModel: inputs.rowModel,
      columns: inputs.columns,
      isDetailOpen: detailOpenRows ? (row) => detailOpenRows.has(row) : undefined,
      treeColumnKey: inputs.treeColumnKey,
      rowIndexOffset: inputs.rowModel.pageStart ?? 0,
      colSpanCache,
    });
    indexInputs.set(lastIndex, inputs);
    return lastIndex;
  };

  let lastFull: {
    rowModel: RowModel<T>;
    pageSize: number | null;
    columns: readonly GridColumn<T>[];
    detailKeys: ReadonlySet<GridRowKey> | null;
    index: CellSpanIndex;
  } | null = null;
  const resolveFull = (
    rowModel: RowModel<T>,
    pageSize: number | null,
    expandedDetailRowKeys?: ReadonlySet<GridRowKey> | null,
  ): CellSpanIndex => {
    const inputs = committedInputs;
    if (inputs === null || !committed.active) {
      return INERT_CELL_SPAN_INDEX;
    }
    const detailKeys = expandedDetailRowKeys && expandedDetailRowKeys.size > 0 ? expandedDetailRowKeys : null;
    // 変更(1.16.0 の実アプリの点検 CS3-05): 描いた表が開いた展開行で切ってあるときは使いません(エクスポートの cellSpans が
    //   画面で展開行を開いているかどうかで変わっていた。出した表に展開行は無いので結ぶ)。
    const committedCutsAtDetail = inputs.detailOpenRows !== null && inputs.detailOpenRows !== undefined && inputs.detailOpenRows.length > 0;
    if (rowModel === inputs.rowModel && detailKeys === null && !committedCutsAtDetail) {
      return committed;
    }
    if (
      lastFull !== null &&
      lastFull.rowModel === rowModel &&
      lastFull.pageSize === pageSize &&
      lastFull.columns === inputs.columns &&
      lastFull.detailKeys === detailKeys
    ) {
      return lastFull.index;
    }
    const index = createCellSpanIndex({
      rowModel,
      columns: inputs.columns,
      treeColumnKey: inputs.treeColumnKey,
      pageSize: pageSize ?? undefined,
      isDetailOpen: detailKeys
        ? (row) => {
            const key = rowModel.getRowKey(row);
            return key !== undefined && detailKeys.has(key);
          }
        : undefined,
      colSpanCache,
    });
    lastFull = { rowModel, pageSize, columns: inputs.columns, detailKeys, index };
    return index;
  };

  const update = ({ index, dispatch }: { index: CellSpanIndex; dispatch?: ((action: GridUiAction) => void) | undefined }) => {
    const changed = index !== committed;
    if (changed) {
      followBase = committed;
    }
    committed = index;
    committedInputs = indexInputs.get(index) ?? null;
    if (!index.active) {
      entry = null;
    }
    if (changed && index.active && dispatch !== undefined) {
      dispatch(gridActions.followCellSpans());
    }
  };

  // 範囲の選択を結合を含むように広げます。起点と終わりが前に広げた範囲の角のまま(Shift+矢印・Shift+クリック)なら、広げる前の
  //   起点と終わりから広げ直します(結合の手前の起点が結合の端へずれていき、縮めても戻らなかった)。広げた角は広げる前の角を覚えます。
  //   変わらなければ given そのもの。
  const expandSelectionRange = (index: CellSpanIndex, given: CellRange): CellRange => {
    const rawStart = rawStarts.get(given.start) ?? given.start;
    const rawEnd = rawEnds.get(given.end) ?? given.end;
    const input = rawStart === given.start && rawEnd === given.end ? given : { ...given, start: rawStart, end: rawEnd };
    const range = expandCellRangeBySpans(index, input);
    if (sameCell(range.start, given.start) && sameCell(range.end, given.end)) {
      return given;
    }
    if (range.start !== rawStart) {
      rawStarts.set(range.start, rawStart);
    }
    if (range.end !== rawEnd) {
      rawEnds.set(range.end, rawEnd);
    }
    return range;
  };

  const cellRect = (cell: CellCoord): CellSpanRect => ({ top: cell.row, bottom: cell.row, left: cell.col, right: cell.col });

  // 追加(1.19.0 / 複数の範囲): 足した範囲(セルの範囲)も結合まで広げます(selectRanges で結合の途中を指した・書き込みで結合が
  //   変わった。マウスで足した範囲は最後の範囲だったときに広げてある)。変わらなければ given そのもの。
  const expandExtraSelections = (index: CellSpanIndex, state: GridUiState): GridUiState => {
    const extras = state.extraSelections;
    if (extras === undefined) {
      return state;
    }
    let changed = false;
    const next = extras.map((selection) => {
      if (selection.type !== 'cell') {
        return selection;
      }
      const range = expandCellRangeBySpans(index, selection.range);
      if (sameCell(range.start, selection.range.start) && sameCell(range.end, selection.range.end)) {
        return selection;
      }
      changed = true;
      return { type: 'cell' as const, range };
    });
    return changed ? { ...state, extraSelections: next } : state;
  };

  const refollow = (state: GridUiState): GridUiState => {
    const index = committed;
    const before = followBase;
    followBase = null;
    if (!index.active) {
      return state;
    }
    let result = state;
    const cell = state.activeCell;
    let active = cell;
    const span = cell === null || state.editingCell !== null ? null : index.getSpan(cell.row, cell.col);
    if (cell !== null && span !== null && (span.top !== cell.row || span.left !== cell.col)) {
      const anchor = { row: span.top, col: span.left };
      entry = { cell, anchor };
      active = anchor;
      result = { ...result, activeCell: anchor };
    }
    if (state.selection?.type === 'cell') {
      const given = state.selection.range;
      let range: CellRange;
      // 範囲がアクティブセルの前の結合そのもの(結合を押した・列を隠して列が替わった)なら、今の結合そのものにします(前の結合の
      //   大きさのまま残ると、隠した列の結合の行の数でほかの列を選んでいた。実アプリの点検 CS1-02)。
      const oldRect = before !== null && cell !== null ? before.expandRect(cellRect(cell)) : null;
      if (
        oldRect !== null &&
        active !== null &&
        Math.min(given.start.row, given.end.row) === oldRect.top &&
        Math.max(given.start.row, given.end.row) === oldRect.bottom &&
        Math.min(given.start.col, given.end.col) === oldRect.left &&
        Math.max(given.start.col, given.end.col) === oldRect.right
      ) {
        const rect = index.expandRect(cellRect(active));
        const next = { start: { row: rect.top, col: rect.left }, end: { row: rect.bottom, col: rect.right } };
        range = sameCell(next.start, given.start) && sameCell(next.end, given.end) ? given : next;
      } else {
        range = expandSelectionRange(index, given);
      }
      if (range !== given) {
        result = { ...result, selection: { type: 'cell', range } };
      }
    }
    return expandExtraSelections(index, result);
  };

  const followState = (previous: GridUiState, next: GridUiState): GridUiState => {
    const index = committed;
    if (!index.active || previous === next) {
      return next;
    }
    let result = next;
    let nextActive = next.activeCell;
    if (next.selection !== previous.selection && next.selection?.type === 'cell') {
      // 変更(1.16.0 の別視点のレビュー): 起点が前に広げた範囲の起点のまま(Shift+矢印・Shift+クリック)なら、広げる前の起点から
      //   広げ直します(結合の手前の起点が結合の端へずれていき、縮めても戻らなかった)。
      // 変更(1.16.0 の実アプリの点検 CS1-03): 終わりも同じく広げる前の終わりから(Shift+← で結合に入って Shift+→ で戻すと、
      //   広げた範囲の端の行から動いていた)。
      const given = next.selection.range;
      const rawStart = rawStarts.get(given.start);
      const range = expandSelectionRange(index, given);
      if (range !== given) {
        result = { ...result, selection: { type: 'cell', range } };
      }
      // 変更(1.16.0 の実アプリの点検 CS2-01): 広げた起点から範囲を選び直した(Shift+クリック = selection/start に今の起点)ときの
      //   アクティブセルも広げる前の起点へ(広げた角に残り、範囲の外になっていた)。
      if (rawStart !== undefined && nextActive === given.start) {
        nextActive = rawStart;
        result = { ...result, activeCell: sameCell(previous.activeCell, rawStart) ? previous.activeCell : rawStart };
      }
    }
    const toAnchor = (cell: CellCoord, previousCell: CellCoord | null): CellCoord | null => {
      const span = index.getSpan(cell.row, cell.col);
      if (span === null || (span.top === cell.row && span.left === cell.col)) {
        return null;
      }
      const anchor = { row: span.top, col: span.left };
      return previousCell !== null && sameCell(previousCell, anchor) ? previousCell : anchor;
    };
    if (nextActive !== previous.activeCell) {
      const cell = nextActive;
      const anchor = cell === null ? null : toAnchor(cell, previous.activeCell);
      if (cell !== null && anchor !== null) {
        entry = { cell, anchor };
        result = { ...result, activeCell: anchor };
      } else {
        // 押した・結合の左上へ動いた・結合の外へ出た(入ったセルを忘れる = 横へ出るときは結合の一番上の行から)。
        entry = null;
      }
    }
    if (next.extraSelections !== previous.extraSelections) {
      result = expandExtraSelections(index, result);
    }
    if (next.editingCell !== previous.editingCell && next.editingCell !== null) {
      const anchor = toAnchor(next.editingCell, previous.editingCell);
      if (anchor !== null) {
        result = { ...result, editingCell: anchor, activeCell: sameCell(result.activeCell, anchor) ? result.activeCell : anchor };
      }
    }
    if (result !== next && isShallowSameState(result, previous)) {
      return previous;
    }
    return result;
  };

  const entryFor = (anchor: CellCoord): CellCoord | null => {
    if (entry === null || !sameCell(entry.anchor, anchor)) {
      return null;
    }
    const span = committed.getSpan(anchor.row, anchor.col);
    if (span === null || span.top !== anchor.row || span.left !== anchor.col) {
      return null;
    }
    const { cell } = entry;
    return cell.row >= span.top && cell.row <= span.bottom && cell.col >= span.left && cell.col <= span.right ? cell : null;
  };

  const reconcileWrites = (prevRows: readonly T[], nextRows: T[], guard?: CellSpanWriteGuard<T>): T[] => {
    const index = committed;
    const inputs = committedInputs;
    if (!index.active || inputs === null || prevRows === nextRows) {
      return nextRows;
    }
    const { rowModel, columns } = inputs;
    const rowCount = rowModel.getRowCount();
    const limit = Math.min(prevRows.length, nextRows.length);
    const drafts = new Map<number, CellWriteDraft<T>>();
    const currentRow = (source: number): T => drafts.get(source)?.row ?? nextRows[source];
    const write = (source: number, column: GridColumn<T>, value: unknown) => {
      let draft = drafts.get(source);
      if (draft === undefined) {
        draft = createCellWriteDraft(nextRows[source]);
        drafts.set(source, draft);
      }
      writeCellValue(draft, column, value);
    };
    const sourceOf = (row: number): number => {
      const source = rowModel.getSourceIndex(row);
      return typeof source === 'number' && source >= 0 && source < limit ? source : -1;
    };
    // 変更(1.16.0 の別視点のレビュー H2): 縦の結合のほかの行へ写すのは、その行のセルが編集できて(readOnly / 列の editable /
    //   canEditCell)、検査(validationMode: 'reject')で拒まれないときだけ(書けない行は今の値のまま = 結合はそこで分かれる)。
    const canPropagate = (row: number, col: number, target: T, column: GridColumn<T>, value: unknown): boolean => {
      if (guard === undefined) {
        return true;
      }
      if (!isViewCellEditable(guard, rowModel, row, col, target, column)) {
        return false;
      }
      return decideCellWrite(column, target, value, guard.validationTexts).action !== 'reject';
    };
    const visited = new Set<string>();
    const applySpan = (span: CellSpanRect) => {
      const key = `${span.top}:${span.left}`;
      if (visited.has(key)) {
        return;
      }
      visited.add(key);
      const topSource = sourceOf(span.top);
      if (topSource < 0) {
        return;
      }
      if (span.left === span.right) {
        // 縦の結合: 左上が変わったら結合のすべての行へ、変わっていなければ隠れた行の変化を戻す。
        const column = columns[span.left];
        const before = getCellValue(prevRows[topSource], column);
        const after = getCellValue(nextRows[topSource], column);
        const anchorChanged = prevRows[topSource] !== nextRows[topSource] && !isSameSpanValue(before, after);
        // 変更(1.16.0 の実アプリの点検 CS3-01): 書き込みの範囲があれば、左上の新しい値を写すのは範囲の中の行だけ。範囲の外の行は
        //   書き込みのまま(貼り付けは書いていない = 前の値のまま、切り取りの元は空にしたまま)で、結合はそこで分かれます。
        const scope = writeScope;
        const scopeHasColumn = scope === null || (span.left >= scope.left && span.left <= scope.right);
        for (let row = span.top + 1; row <= span.bottom; row += 1) {
          const source = sourceOf(row);
          if (source < 0) {
            continue;
          }
          if (anchorChanged && scope !== null && (!scopeHasColumn || row < scope.top || row > scope.bottom)) {
            continue;
          }
          if (anchorChanged) {
            const target = currentRow(source);
            if (!isSameSpanValue(getCellValue(target, column), after)) {
              if (canPropagate(row, span.left, target, column, after)) {
                write(source, column, after);
              } else if (prevRows[source] !== nextRows[source]) {
                // 書けない行へ来た値(貼り付けなど)も戻します(前の値のまま)。
                const previous = getCellValue(prevRows[source], column);
                if (!isSameSpanValue(getCellValue(target, column), previous)) {
                  write(source, column, previous);
                }
              }
            }
          } else if (prevRows[source] !== nextRows[source]) {
            const previous = getCellValue(prevRows[source], column);
            if (!isSameSpanValue(getCellValue(currentRow(source), column), previous)) {
              write(source, column, previous);
            }
          }
        }
        return;
      }
      // 横の結合: 隠れた右の列の変化を戻す。
      if (prevRows[topSource] === nextRows[topSource]) {
        return;
      }
      for (let col = span.left + 1; col <= span.right; col += 1) {
        const column = columns[col];
        const previous = getCellValue(prevRows[topSource], column);
        if (!isSameSpanValue(getCellValue(currentRow(topSource), column), previous)) {
          write(topSource, column, previous);
        }
      }
    };
    // 変わった行にかかる結合だけを回ります(縦の結合は列ごとに二分探索、横の結合は結合のある行の組だけ)。
    const lastCol = columns.length - 1;
    for (let row = 0; row < rowCount; row += 1) {
      const source = sourceOf(row);
      if (source < 0 || prevRows[source] === nextRows[source]) {
        continue;
      }
      index.forEachSpan({ top: row, bottom: row, left: 0, right: lastCol }, applySpan);
    }
    if (drafts.size === 0) {
      return nextRows;
    }
    const out = nextRows.slice();
    for (const [source, draft] of drafts) {
      // 変更(1.16.0 の実アプリの点検 CS6-01): 戻した結果が前の行と同じ値なら前の行のまま(隠れたセルへの Delete など、何も変え
      //   ない書き込みで onRowsChange と元に戻すの 1 つを作っていた)。
      out[source] = source < prevRows.length && isShallowSameRow(draft.row, prevRows[source]) ? prevRows[source] : draft.row;
    }
    if (out.length === prevRows.length && out.every((row, source) => row === prevRows[source])) {
      return prevRows as T[];
    }
    return out;
  };

  const scopeWrites = <R,>(area: CellSpanRect | null, run: () => R): R => {
    const previous = writeScope;
    writeScope = area;
    try {
      return run();
    } finally {
      writeScope = previous;
    }
  };

  return {
    resolve,
    resolveFull,
    update,
    current: () => committed,
    followState,
    refollow,
    entryFor,
    reconcileWrites,
    scopeWrites,
    rawStart: (start) => rawStarts.get(start) ?? start,
    rawEnd: (end) => rawEnds.get(end) ?? end,
    warnings: ({ isServerSide, columns, treeColumnKey }) => {
      const out: { id: string; message: string }[] = [];
      if (isServerSide && hasCellSpanColumns(columns)) {
        out.push({
          id: 'cellSpan:serverSide',
          message:
            '[SpreadsheetGrid] 列の spanRows / colSpan は serverSide(dataSource)では効きません(セルを結合せずに描きます)。\n' +
            '[SpreadsheetGrid] Column spanRows / colSpan have no effect with serverSide (dataSource). Cells are drawn without merging.',
        });
      }
      const treeColumn =
        treeColumnKey === undefined || isServerSide ? undefined : columns.find((column) => column.key === treeColumnKey);
      if (treeColumn !== undefined && (treeColumn.spanRows || treeColumn.colSpan)) {
        out.push({
          id: 'cellSpan:treeColumn',
          message:
            `[SpreadsheetGrid] ツリーデータの木の列(treeData.column = "${treeColumnKey}")の spanRows / colSpan は効きません(木の列は結合しない)。\n` +
            `[SpreadsheetGrid] spanRows / colSpan on the tree column (treeData.column = "${treeColumnKey}") have no effect. The tree column is never merged.`,
        });
      }
      return out;
    },
    // 変更(1.16.0 の実アプリの点検 CS5-04): 外した後も描いた表は残します(外したグリッドのハンドルの読むメソッドは外したときの
    //   値を返す = getExportData({ includeCellSpans: true }) の cellSpans が空になっていた)。キーで入ったセルなどの操作の途中の
    //   控えだけを捨てます。
    dispose: () => {
      entry = null;
      writeScope = null;
      followBase = null;
    },
  };
};