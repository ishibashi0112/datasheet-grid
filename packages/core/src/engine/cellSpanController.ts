// 追加(1.16.0 / セルの結合): 結合の表を描く・操作する所へ渡すコントローラです(機能 cellSpan。React 非依存)。
//   - resolve: 描くときの結合の表(logic/cellSpans)。入力(行モデル・見えている列の並び・展開行を開いている行・木の列・止めるか)が
//     同じなら同じ表を返します。colSpan の答えの控えは列の key の並びが同じ間だけ持ち越します。
//   - update: 描いた(コミットした)表を受けます。エンジンの reducer の包み(followState)・キー・書き込みはこの表を読みます。
//   - followState: 範囲の選択を結合を含むように広げ、アクティブセルと編集するセルを結合の左上へ寄せます。キーで結合に入ったときは
//     入ったセルを覚え(entryFor)、横へ出るときはその行、縦へ出るときはその列から動きます(Excel と同じ)。
//   - reconcileWrites: グリッドの書き込み(編集の確定・チェックボックス・貼り付け・切り取り・Delete・置換)の後の行に、結合の決まり
//     を当てます。縦の結合の左上を書いたら結合したすべての行へ同じ値、隠れたセル(縦の結合の 2 行目以降・横の結合の右の列)へ来た
//     値は捨てます(前の値へ戻す)。onRowsChange は呼び出し側が 1 回だけ呼ぶので、元に戻すも 1 回です。
import type { CellCoord, GridColumn, GridUiState, RowModel } from '../model/gridTypes.unbound';
import {
  createCellSpanIndex,
  expandCellRangeBySpans,
  hasCellSpanColumns,
  INERT_CELL_SPAN_INDEX,
  isSameSpanValue,
  type CellSpanIndex,
  type CellSpanRect,
} from '../logic/cellSpans';
import { createCellWriteDraft, getCellValue, writeCellValue, type CellWriteDraft } from '../utils/permissions';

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
  resolveFull: (rowModel: RowModel<T>, pageSize: number | null) => CellSpanIndex;
  update: (args: { index: CellSpanIndex }) => void;
  current: () => CellSpanIndex;
  followState: (previous: GridUiState, next: GridUiState) => GridUiState;
  // キーで結合に入ったときの入ったセル(anchor がその結合の左上のときだけ)。
  entryFor: (anchor: CellCoord) => CellCoord | null;
  reconcileWrites: (prevRows: readonly T[], nextRows: T[]) => T[];
  // 開発時の警告(結合を書いた列があるのに効かない書き方)。serverSide(dataSource)では結ばない。
  warnings: (inputs: { isServerSide: boolean; columns: readonly GridColumn<T>[] }) => { id: string; message: string }[];
  dispose: () => void;
};

const sameCell = (left: CellCoord | null, right: CellCoord | null): boolean =>
  left === right || (left !== null && right !== null && left.row === right.row && left.col === right.col);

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
  // colSpan の答えの控え(列の key の並びが変わったら作り直す)。
  let colSpanCache = new WeakMap<object, Map<string, number>>();
  let colSpanCacheKeys = '';
  const colSpanCacheFor = (columns: readonly GridColumn<T>[]): WeakMap<object, Map<string, number>> => {
    const keys = columns.map((column) => column.key).join('\u0000');
    if (keys !== colSpanCacheKeys) {
      colSpanCacheKeys = keys;
      colSpanCache = new WeakMap();
    }
    return colSpanCache;
  };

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
      colSpanCache: colSpanCacheFor(inputs.columns),
    });
    indexInputs.set(lastIndex, inputs);
    return lastIndex;
  };

  let lastFull: { rowModel: RowModel<T>; pageSize: number | null; columns: readonly GridColumn<T>[]; index: CellSpanIndex } | null =
    null;
  const resolveFull = (rowModel: RowModel<T>, pageSize: number | null): CellSpanIndex => {
    const inputs = committedInputs;
    if (inputs === null || !committed.active) {
      return INERT_CELL_SPAN_INDEX;
    }
    if (rowModel === inputs.rowModel) {
      return committed;
    }
    if (lastFull !== null && lastFull.rowModel === rowModel && lastFull.pageSize === pageSize && lastFull.columns === inputs.columns) {
      return lastFull.index;
    }
    const index = createCellSpanIndex({
      rowModel,
      columns: inputs.columns,
      treeColumnKey: inputs.treeColumnKey,
      pageSize: pageSize ?? undefined,
      colSpanCache: colSpanCacheFor(inputs.columns),
    });
    lastFull = { rowModel, pageSize, columns: inputs.columns, index };
    return index;
  };

  const update = ({ index }: { index: CellSpanIndex }) => {
    committed = index;
    committedInputs = indexInputs.get(index) ?? null;
    if (!index.active) {
      entry = null;
    }
  };

  const followState = (previous: GridUiState, next: GridUiState): GridUiState => {
    const index = committed;
    if (!index.active || previous === next) {
      return next;
    }
    let result = next;
    if (next.selection !== previous.selection && next.selection?.type === 'cell') {
      const range = expandCellRangeBySpans(index, next.selection.range);
      if (range !== next.selection.range) {
        result = { ...result, selection: { type: 'cell', range } };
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
    if (next.activeCell !== previous.activeCell) {
      const cell = next.activeCell;
      const anchor = cell === null ? null : toAnchor(cell, previous.activeCell);
      if (cell !== null && anchor !== null) {
        entry = { cell, anchor };
        result = { ...result, activeCell: anchor };
      } else {
        // 押した・結合の左上へ動いた・結合の外へ出た(入ったセルを忘れる = 横へ出るときは結合の一番上の行から)。
        entry = null;
      }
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

  const reconcileWrites = (prevRows: readonly T[], nextRows: T[]): T[] => {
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
        for (let row = span.top + 1; row <= span.bottom; row += 1) {
          const source = sourceOf(row);
          if (source < 0) {
            continue;
          }
          if (anchorChanged) {
            if (!isSameSpanValue(getCellValue(currentRow(source), column), after)) {
              write(source, column, after);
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
    for (let row = 0; row < rowCount; row += 1) {
      const source = sourceOf(row);
      if (source < 0 || prevRows[source] === nextRows[source]) {
        continue;
      }
      for (let col = 0; col < columns.length; col += 1) {
        const span = index.getSpan(row, col);
        if (span !== null) {
          applySpan(span);
        }
      }
    }
    if (drafts.size === 0) {
      return nextRows;
    }
    const out = nextRows.slice();
    for (const [source, draft] of drafts) {
      out[source] = draft.row;
    }
    return out;
  };

  return {
    resolve,
    resolveFull,
    update,
    current: () => committed,
    followState,
    entryFor,
    reconcileWrites,
    warnings: ({ isServerSide, columns }) =>
      isServerSide && hasCellSpanColumns(columns)
        ? [
            {
              id: 'cellSpan:serverSide',
              message:
                '[SpreadsheetGrid] 列の spanRows / colSpan は serverSide(dataSource)では効きません(セルを結合せずに描きます)。\n' +
                '[SpreadsheetGrid] Column spanRows / colSpan have no effect with serverSide (dataSource). Cells are drawn without merging.',
            },
          ]
        : [],
    dispose: () => {
      committed = INERT_CELL_SPAN_INDEX;
      committedInputs = null;
      entry = null;
    },
  };
};