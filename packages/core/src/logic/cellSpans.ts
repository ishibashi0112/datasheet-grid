// 追加(1.16.0 / セルの結合): 結合の表です(React 非依存)。列の spanRows(今の並びで同じ値の行を縦に 1 つのセルに)と
//   colSpan(セルが右の列も使う)から、表示の行(行モデルの番号 = ページ送りのときはページの中の番号)× 見えている列の並びの
//   番号で、どのセルが結合しているかを答えます。rows には何も書かず、行モデルと列の並びが変わるたびに作り直します。
//   - 縦の結合は spanRows の列ごとに、全部の行を 1 回だけ見て「2 行以上続く結合」の [始め, 終わり] を型付きの配列に持ちます
//     (列を初めて聞かれたときに作る)。切る所: データの行でない行(グループ行・ラベル行・入力行・削除の行・読み込んでいない行)、
//     展開行を開いている行の後、ツリーデータで深さが違う行(親と子はつながない。同じ深さで隣り合う行はきょうだい)、ページの境目。
//   - 横の結合は行ごとに遅れて求めます(colSpan を呼ぶのは colSpan のある列だけ。答えは colSpan の関数・列の key・行の
//     オブジェクトで覚える = 呼び出し側の colSpanCache)。見えている列の並びで数え、固定列の境目(左固定 / 中央 / 右固定)・
//     合成列・2 行以上の縦の結合にかかるセルの手前で切ります(縦の結合が勝つ)。縦の結合の中のセルの colSpan は使いません。
//     行ごとの答えは結合のある行だけを持ちます(求めたかは行の数のビット。100 万行の列の選択でも行ごとの配列を作らない)。
//   - ツリーデータの集計のセル(子を持つ行の aggFunc の列)は結ばず、そこで切ります(見えている値は行の値でないため)。
//   - 結合は縦か横のどちらか(縦は 1 列、横は 1 行)。範囲の選択を広げる expandRect、範囲の中の結合を回る forEachSpan。
import type { GridColumn, GridRowKey, RowModel } from '../model/gridTypes.unbound';
import { getCellValue } from '../utils/permissions';
import { isSyntheticColumnKey } from './detailRow';

/** 結合の矩形(表示の行と見えている列の並びの番号。どちらも両端を含む)。 */
export type CellSpanRect = { top: number; bottom: number; left: number; right: number };

export type CellSpanIndex = {
  // spanRows / colSpan の列が 1 つでもあるか(結合が 0 個でも true)。false の表は何もしない。
  readonly active: boolean;
  // このセルを含む結合(2 セル以上)。無ければ null。
  getSpan: (row: number, col: number) => CellSpanRect | null;
  // 結合の左上でない、結合に隠れたセルか。
  isCovered: (row: number, col: number) => boolean;
  // 矩形にかかる結合をすべて含むように広げた矩形(変わらなければ同じオブジェクト)。
  expandRect: (rect: CellSpanRect) => CellSpanRect;
  // 矩形にかかる結合を 1 回ずつ回ります(縦の結合を列の順に、次に横の結合を行の順に)。
  forEachSpan: (rect: CellSpanRect, visit: (span: CellSpanRect) => void) => void;
  // 行と列を選んだ表(書式つきのコピー・エクスポート)の中の結合。rowViews / colViews は表示の行と列の番号(行は昇順。
  //   飛ばした行や列・表示に無い列(-1)があってよい)で、答えはその並びの位置。表の外へはみ出す結合は表の中で切り、
  //   2 セル以上残るものだけ。
  spansIn: (rowViews: readonly number[], colViews: readonly number[]) => CellSpanPlacement[];
};

/** 選んだ表の中の結合(位置は rowViews / colViews の並びの番号)。 */
export type CellSpanPlacement = { row: number; col: number; rowSpan: number; colSpan: number };

export type CellSpanIndexInputs<T> = {
  rowModel: RowModel<T>;
  // 見えている列(左固定 → 中央 → 右固定の並び = orderedColumns)。
  columns: readonly GridColumn<T>[];
  // 展開行を開いている行か(その行の後で縦の結合を切る)。無ければ開いている行は無い。
  isDetailOpen?: ((row: number) => boolean) | undefined;
  // ツリーデータの木の列の key(木の列は結合しない = 行ごとに開閉の印があるため)。
  treeColumnKey?: string | undefined;
  // ページ送りの 1 ページの行の数(全部の行の行モデルで、ページの境目で切るとき。ページの中の行モデルでは省略)。
  pageSize?: number | undefined;
  // colSpan の ctx の rowIndex に足す数(ページ送りの今のページの先頭の行の通し番号)。
  rowIndexOffset?: number | undefined;
  // colSpan の答えの控え(createColSpanCache)。表を作り直しても同じものを渡すと、同じ行のオブジェクトへは聞き直しません。
  colSpanCache?: ColSpanCache | undefined;
};

// 追加(1.16.0 の別視点のレビュー): colSpan の答えの控えです(colSpan の関数 → 列の key → 行のオブジェクト → 答え)。関数が
//   替わった(列の定義を作り直した)ら聞き直します。答えは行のオブジェクトごとなので、ctx の rowIndex / rowKey で答えを変える
//   colSpan は並びが変わっても前の答えのまま(ドキュメントに記載)。
export type ColSpanCache = WeakMap<object, Map<string, WeakMap<object, number>>>;
export const createColSpanCache = (): ColSpanCache => new WeakMap();

const EMPTY_RUNS = new Int32Array(0);

// 空の値(null / undefined / '' / 空の配列)は既定の比べ方では結ばない(大きな空のセルが並ぶのを避ける)。
export const isEmptySpanValue = (value: unknown): boolean =>
  value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0);

// 既定の比べ方: Object.is。Date は時刻、配列(複数選択)は中身を順に Object.is で。
export const isSameSpanValue = (left: unknown, right: unknown): boolean => {
  if (Object.is(left, right)) {
    return true;
  }
  if (left instanceof Date && right instanceof Date) {
    return Object.is(left.getTime(), right.getTime());
  }
  if (Array.isArray(left) && Array.isArray(right)) {
    if (left.length !== right.length) {
      return false;
    }
    for (let index = 0; index < left.length; index += 1) {
      if (!Object.is(left[index], right[index])) {
        return false;
      }
    }
    return true;
  }
  return false;
};

// 列のペイン(0 = 左固定 / 1 = 中央 / 2 = 右固定)。
const paneOf = <T,>(column: GridColumn<T>): number =>
  column.pinned === 'left' ? 0 : column.pinned === 'right' ? 2 : 1;

const toSpanWidth = (value: unknown): number => {
  const width = typeof value === 'number' ? Math.floor(value) : 1;
  return Number.isFinite(width) && width > 1 ? width : 1;
};

// 結合の無い表の代役(機能 cellSpan が無い構成・行ドラッグの間・serverSide)。
export const INERT_CELL_SPAN_INDEX: CellSpanIndex = {
  active: false,
  getSpan: () => null,
  isCovered: () => false,
  expandRect: (rect) => rect,
  forEachSpan: () => {},
  spansIn: () => [],
};

// 列が結合を持ちうるか(spanRows / colSpan のどちらか。合成列と木の列は結ばない)。
const canSpanColumn = <T,>(column: GridColumn<T>, treeColumnKey: string | undefined): boolean =>
  !isSyntheticColumnKey(column.key) && column.key !== treeColumnKey;

export const hasCellSpanColumns = <T,>(columns: readonly GridColumn<T>[]): boolean =>
  columns.some(
    (column) =>
      (column.spanRows !== undefined && column.spanRows !== false) || typeof column.colSpan === 'function',
  );

export const createCellSpanIndex = <T,>(inputs: CellSpanIndexInputs<T>): CellSpanIndex => {
  const { rowModel, columns, isDetailOpen, treeColumnKey, pageSize, rowIndexOffset = 0, colSpanCache } = inputs;
  const columnCount = columns.length;
  const spanRowsCols: number[] = [];
  const colSpanCols: number[] = [];
  const panes = new Int8Array(columnCount);
  const blocked = new Uint8Array(columnCount);
  for (let col = 0; col < columnCount; col += 1) {
    const column = columns[col];
    panes[col] = paneOf(column);
    if (!canSpanColumn(column, treeColumnKey)) {
      blocked[col] = 1;
      continue;
    }
    if (column.spanRows !== undefined && column.spanRows !== false) {
      spanRowsCols.push(col);
    }
    if (typeof column.colSpan === 'function') {
      colSpanCols.push(col);
    }
  }
  if (spanRowsCols.length === 0 && colSpanCols.length === 0) {
    return hasCellSpanColumns(columns) ? { ...INERT_CELL_SPAN_INDEX, active: true } : INERT_CELL_SPAN_INDEX;
  }
  const rowCount = rowModel.getRowCount();

  // データの行(結合できる行)なら行、ほかは undefined。
  const dataRowAt = (row: number): T | undefined => {
    if (rowModel.getGroupRow?.(row) || rowModel.getLabelRow?.(row) || rowModel.getRemovedRow?.(row) !== undefined) {
      return undefined;
    }
    if (rowModel.newRow !== undefined && rowModel.newRow.index === row) {
      return undefined;
    }
    return rowModel.getRow(row) ?? undefined;
  };
  // ツリーデータの集計のセルか(子を持つ行の aggFunc の列。見えている値は行の値でないので結ばない)。
  const isAggregateCell = (row: number, column: GridColumn<T>): boolean => {
    const aggregates = rowModel.getTreeRow?.(row)?.aggregates;
    return aggregates !== undefined && column.key in aggregates;
  };
  // 上の行 previous と下の行 row(隣り合う 2 行)を結べる並びか(値は見ない)。
  const canJoinRows = (previous: number, row: number): boolean => {
    if (pageSize !== undefined && pageSize > 0 && row % pageSize === 0) {
      return false;
    }
    if (isDetailOpen?.(previous)) {
      return false;
    }
    if (rowModel.getTreeRow) {
      const above = rowModel.getTreeRow(previous);
      const below = rowModel.getTreeRow(row);
      if ((above?.level ?? 0) !== (below?.level ?? 0)) {
        return false;
      }
    }
    return true;
  };

  // ── 縦の結合(列ごとに遅れて作る) ──
  const runsByCol = new Map<number, Int32Array>();
  const buildRuns = (col: number): Int32Array => {
    const column = columns[col];
    const rule = column.spanRows;
    const custom = typeof rule === 'function' ? rule : null;
    const pairs: number[] = [];
    let runStart = -1;
    let previousRow: T | undefined;
    let previousValue: unknown;
    for (let row = 0; row < rowCount; row += 1) {
      const data = dataRowAt(row);
      const current = data !== undefined && isAggregateCell(row, column) ? undefined : data;
      if (current === undefined) {
        if (runStart >= 0) {
          pairs.push(runStart, row - 1);
          runStart = -1;
        }
        previousRow = undefined;
        continue;
      }
      const value = getCellValue(current, column);
      let joined = false;
      if (previousRow !== undefined && canJoinRows(row - 1, row)) {
        joined = custom
          ? custom({ valueA: previousValue, valueB: value, rowA: previousRow, rowB: current, column }) === true
          : !isEmptySpanValue(value) && isSameSpanValue(previousValue, value);
      }
      if (joined) {
        if (runStart < 0) {
          runStart = row - 1;
        }
      } else if (runStart >= 0) {
        pairs.push(runStart, row - 1);
        runStart = -1;
      }
      previousRow = current;
      previousValue = value;
    }
    if (runStart >= 0) {
      pairs.push(runStart, rowCount - 1);
    }
    return pairs.length === 0 ? EMPTY_RUNS : Int32Array.from(pairs);
  };
  const runsOf = (col: number): Int32Array => {
    let runs = runsByCol.get(col);
    if (runs === undefined) {
      runs = buildRuns(col);
      runsByCol.set(col, runs);
    }
    return runs;
  };
  const isSpanRowsCol = new Uint8Array(columnCount);
  for (const col of spanRowsCols) {
    isSpanRowsCol[col] = 1;
  }
  // 終わりが row 以上の最初の結合の番号(結合の数のとき無し)。
  const firstRunEndingAtOrAfter = (runs: Int32Array, row: number): number => {
    let low = 0;
    let high = runs.length / 2;
    while (low < high) {
      const mid = (low + high) >>> 1;
      if (runs[mid * 2 + 1] < row) {
        low = mid + 1;
      } else {
        high = mid;
      }
    }
    return low;
  };
  // row を含む縦の結合の番号(無ければ -1)。
  const runIndexAt = (col: number, row: number): number => {
    if (isSpanRowsCol[col] !== 1) {
      return -1;
    }
    const runs = runsOf(col);
    const index = firstRunEndingAtOrAfter(runs, row);
    return index * 2 < runs.length && runs[index * 2] <= row ? index : -1;
  };

  // ── 横の結合(行ごとに遅れて作る) ──
  // 行の結合は [左の列, 右の列] の組を左から並べた配列で、結合のある行だけを持ちます(求めたかは行ごとのビット)。
  const hasColSpan = colSpanCols.length > 0;
  let computedRows: Uint8Array | null = null;
  const rowPairs = new Map<number, Int32Array>();
  const colSpanWidth = (
    column: GridColumn<T>,
    colSpan: NonNullable<GridColumn<T>['colSpan']>,
    current: T,
    row: number,
  ): number => {
    let byRow: WeakMap<object, number> | undefined;
    if (colSpanCache !== undefined && typeof current === 'object' && current !== null) {
      let byKey = colSpanCache.get(colSpan);
      if (byKey === undefined) {
        byKey = new Map();
        colSpanCache.set(colSpan, byKey);
      }
      byRow = byKey.get(column.key);
      if (byRow === undefined) {
        byRow = new WeakMap();
        byKey.set(column.key, byRow);
      }
      const cached = byRow.get(current);
      if (cached !== undefined) {
        return cached;
      }
    }
    const width = toSpanWidth(
      colSpan({
        row: current,
        rowIndex: row + rowIndexOffset,
        rowKey: rowModel.getRowKey(row) as GridRowKey,
        column,
        value: getCellValue(current, column),
      }),
    );
    byRow?.set(current as object, width);
    return width;
  };
  const buildPairs = (row: number): Int32Array | null => {
    const current = dataRowAt(row);
    if (current === undefined) {
      return null;
    }
    let pairs: number[] | null = null;
    let coveredUntil = -1;
    for (const col of colSpanCols) {
      if (col <= coveredUntil || runIndexAt(col, row) >= 0) {
        continue;
      }
      const column = columns[col];
      const colSpan = column.colSpan;
      if (typeof colSpan !== 'function' || isAggregateCell(row, column)) {
        continue;
      }
      const width = colSpanWidth(column, colSpan, current, row);
      if (width <= 1) {
        continue;
      }
      let end = col;
      for (let next = col + 1; next < col + width && next < columnCount; next += 1) {
        if (panes[next] !== panes[col] || blocked[next] === 1 || runIndexAt(next, row) >= 0 || isAggregateCell(row, columns[next])) {
          break;
        }
        end = next;
      }
      if (end === col) {
        continue;
      }
      (pairs ??= []).push(col, end);
      coveredUntil = end;
    }
    return pairs === null ? null : Int32Array.from(pairs);
  };
  const pairsOf = (row: number): Int32Array | null => {
    if (!hasColSpan || row < 0 || row >= rowCount) {
      return null;
    }
    computedRows ??= new Uint8Array(rowCount);
    if (computedRows[row] === 1) {
      return rowPairs.get(row) ?? null;
    }
    computedRows[row] = 1;
    const pairs = buildPairs(row);
    if (pairs !== null) {
      rowPairs.set(row, pairs);
    }
    return pairs;
  };
  // col を含む横の結合の組の位置(pairs の偶数の番号。無ければ -1)。
  const pairIndexAt = (pairs: Int32Array, col: number): number => {
    for (let at = 0; at < pairs.length; at += 2) {
      if (pairs[at] > col) {
        return -1;
      }
      if (pairs[at + 1] >= col) {
        return at;
      }
    }
    return -1;
  };

  const getSpan = (row: number, col: number): CellSpanRect | null => {
    if (row < 0 || row >= rowCount || col < 0 || col >= columnCount) {
      return null;
    }
    const runIndex = runIndexAt(col, row);
    if (runIndex >= 0) {
      const runs = runsOf(col);
      return { top: runs[runIndex * 2], bottom: runs[runIndex * 2 + 1], left: col, right: col };
    }
    const pairs = pairsOf(row);
    if (pairs === null) {
      return null;
    }
    const at = pairIndexAt(pairs, col);
    return at < 0 ? null : { top: row, bottom: row, left: pairs[at], right: pairs[at + 1] };
  };

  const isCovered = (row: number, col: number): boolean => {
    const span = getSpan(row, col);
    return span !== null && (span.top !== row || span.left !== col);
  };

  // 左の端の列が左から覆われうるか / 右の端の列が右へ伸びうるか(覆いうる colSpan の列が同じペインに無ければ行を見ない)。
  const coverableFromLeft = new Uint8Array(columnCount);
  const extendableRight = new Uint8Array(columnCount);
  if (hasColSpan) {
    for (let col = 0; col < columnCount; col += 1) {
      let seen = false;
      for (let previous = col - 1; previous >= 0; previous -= 1) {
        if (panes[previous] !== panes[col] || blocked[previous] === 1) {
          break;
        }
        if (typeof columns[previous].colSpan === 'function') {
          seen = true;
          break;
        }
      }
      coverableFromLeft[col] = seen && blocked[col] !== 1 ? 1 : 0;
      const nextSamePane = col + 1 < columnCount && panes[col + 1] === panes[col] && blocked[col + 1] !== 1;
      extendableRight[col] =
        nextSamePane && (typeof columns[col].colSpan === 'function' || coverableFromLeft[col] === 1) ? 1 : 0;
    }
  }

  // 変更(1.16.0 の別視点のレビュー): 渡した矩形より狭くはしません(表の外へはみ出した矩形の端はそのまま)。横の結合は、左右の
  //   端の列が同じ間は広がった行だけを見ます(縦に広がるたびに全部の行を見直さない)。
  const expandRect = (rect: CellSpanRect): CellSpanRect => {
    let top = Math.max(0, rect.top);
    let bottom = Math.min(rowCount - 1, rect.bottom);
    let { left, right } = rect;
    if (top > bottom || left > right) {
      return rect;
    }
    let grew = false;
    let checkedLeft = -1;
    let checkedRight = -1;
    let checkedTop = 0;
    let checkedBottom = -1;
    const visitRow = (row: number) => {
      const pairs = pairsOf(row);
      if (pairs === null) {
        return;
      }
      const atLeft = pairIndexAt(pairs, left);
      if (atLeft >= 0 && pairs[atLeft] < left) {
        left = pairs[atLeft];
        grew = true;
      }
      const atRight = pairIndexAt(pairs, right);
      if (atRight >= 0 && pairs[atRight + 1] > right) {
        right = pairs[atRight + 1];
        grew = true;
      }
    };
    for (;;) {
      const before = { top, bottom, left, right };
      for (const col of spanRowsCols) {
        if (col < left || col > right) {
          continue;
        }
        const runs = runsOf(col);
        if (runs.length === 0) {
          continue;
        }
        const atTop = runIndexAt(col, top);
        if (atTop >= 0 && runs[atTop * 2] < top) {
          top = runs[atTop * 2];
        }
        const atBottom = runIndexAt(col, bottom);
        if (atBottom >= 0 && runs[atBottom * 2 + 1] > bottom) {
          bottom = runs[atBottom * 2 + 1];
        }
      }
      if (hasColSpan && (coverableFromLeft[left] === 1 || extendableRight[right] === 1)) {
        const walkLeft = left;
        const walkRight = right;
        if (walkLeft !== checkedLeft || walkRight !== checkedRight) {
          for (let row = top; row <= bottom; row += 1) {
            visitRow(row);
          }
        } else {
          for (let row = top; row < checkedTop; row += 1) {
            visitRow(row);
          }
          for (let row = checkedBottom + 1; row <= bottom; row += 1) {
            visitRow(row);
          }
        }
        checkedLeft = walkLeft;
        checkedRight = walkRight;
        checkedTop = top;
        checkedBottom = bottom;
      }
      if (top === before.top && bottom === before.bottom && left === before.left && right === before.right) {
        break;
      }
      grew = true;
    }
    if (!grew) {
      return rect;
    }
    return { top: Math.min(top, rect.top), bottom: Math.max(bottom, rect.bottom), left, right };
  };

  const forEachSpan = (rect: CellSpanRect, visit: (span: CellSpanRect) => void): void => {
    const top = Math.max(0, rect.top);
    const bottom = Math.min(rowCount - 1, rect.bottom);
    if (top > bottom) {
      return;
    }
    for (const col of spanRowsCols) {
      if (col < rect.left || col > rect.right) {
        continue;
      }
      const runs = runsOf(col);
      for (let index = firstRunEndingAtOrAfter(runs, top); index * 2 < runs.length; index += 1) {
        const start = runs[index * 2];
        if (start > bottom) {
          break;
        }
        visit({ top: start, bottom: runs[index * 2 + 1], left: col, right: col });
      }
    }
    if (!hasColSpan) {
      return;
    }
    for (let row = top; row <= bottom; row += 1) {
      const pairs = pairsOf(row);
      if (pairs === null) {
        continue;
      }
      for (let at = 0; at < pairs.length; at += 2) {
        if (pairs[at + 1] < rect.left) {
          continue;
        }
        if (pairs[at] > rect.right) {
          break;
        }
        visit({ top: row, bottom: row, left: pairs[at], right: pairs[at + 1] });
      }
    }
  };

  const index: CellSpanIndex = {
    active: true,
    getSpan,
    isCovered,
    expandRect,
    forEachSpan,
    spansIn: (rowViews, colViews) => collectSpansIn(index, rowViews, colViews),
  };
  return index;
};

// 昇順の並びで value 以上の最初の位置。
const lowerBound = (values: readonly number[], value: number): number => {
  let low = 0;
  let high = values.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (values[mid] < value) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }
  return low;
};

const collectSpansIn = (index: CellSpanIndex, rowViews: readonly number[], colViews: readonly number[]): CellSpanPlacement[] => {
  const out: CellSpanPlacement[] = [];
  // 列は表示の列の番号 → 位置(表に無い列 = -1 やグループ元の列のように並びが前後する列があってよい)。
  const colPosition = new Map<number, number>();
  let left = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  colViews.forEach((view, position) => {
    if (view >= 0 && !colPosition.has(view)) {
      colPosition.set(view, position);
      left = Math.min(left, view);
      right = Math.max(right, view);
    }
  });
  if (rowViews.length === 0 || colPosition.size === 0) {
    return out;
  }
  const rect = { top: rowViews[0], bottom: rowViews[rowViews.length - 1], left, right };
  index.forEachSpan(rect, (span) => {
    const row = lowerBound(rowViews, span.top);
    const rowSpan = lowerBound(rowViews, span.bottom + 1) - row;
    // 列は結合の左から、表で隣り合う位置が続く所まで。
    let col = -1;
    let colSpan = 0;
    for (let view = span.left; view <= span.right; view += 1) {
      const position = colPosition.get(view);
      if (position === undefined) {
        continue;
      }
      if (col < 0) {
        col = position;
        colSpan = 1;
      } else if (position === col + colSpan) {
        colSpan += 1;
      } else {
        break;
      }
    }
    if (rowSpan > 0 && colSpan > 0 && rowSpan * colSpan > 1) {
      out.push({ row, col, rowSpan, colSpan });
    }
  });
  return out;
};

// 範囲(起点 start と終わり end)を結合を含むように広げます。向き(起点が上か下か、左か右か)はそのまま。変わらなければ同じ範囲。
export const expandCellRangeBySpans = <R extends { start: { row: number; col: number }; end: { row: number; col: number } }>(
  index: CellSpanIndex,
  range: R,
): R => {
  if (!index.active) {
    return range;
  }
  const { start, end } = range;
  const rect = {
    top: Math.min(start.row, end.row),
    bottom: Math.max(start.row, end.row),
    left: Math.min(start.col, end.col),
    right: Math.max(start.col, end.col),
  };
  const expanded = index.expandRect(rect);
  if (expanded === rect) {
    return range;
  }
  const downward = start.row <= end.row;
  const rightward = start.col <= end.col;
  return {
    ...range,
    start: {
      row: downward ? expanded.top : expanded.bottom,
      col: rightward ? expanded.left : expanded.right,
    },
    end: {
      row: downward ? expanded.bottom : expanded.top,
      col: rightward ? expanded.right : expanded.left,
    },
  };
};