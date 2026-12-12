// 追加(1.19.0 / 複数の範囲 multiRangeSelection): 範囲を Ctrl / ⌘ で足した表の純ロジックです(React 非依存。機能の部品)。
//   - 範囲(GridSelection)を表の長方形(行・列の index の両端を含む区間)へ直す: 行の範囲はすべての列、列の範囲はすべての行。
//   - 重ならない帯(行の区間ごとに選んだ列の区間)へ分ける: 描くセルの印・集計・下部バーの数・検索の「選んだ範囲だけ」が読む。
//     重なったセルは 1 回だけ数える。帯は行の順で、帯の中の列の区間も左から(重ならない)。
//   - コピーのつなぎ方: すべての範囲の行が同じで重ならなければ左の範囲から列を、列が同じで重ならなければ上の範囲から行をつなぐ
//     (範囲の間の列・行は出さない)。ほかはつなげない(null)。
//   範囲の状態(足す・外す・最後の範囲だけ広げる)は本体の reducer(model/gridReducer)にあり、ここは読むだけです。
import type { GridColumn, GridSelection, SpreadsheetGridSelectionStats } from '../model/gridTypes.unbound';
import { isMacPlatform } from './contextMenuItems';
import { isSyntheticColumnKey } from './detailRow';
import { formatGridSelectionLabel, type GridColumnNamer, type GridRowNumberer } from './gridBarSummary';
import { formatLocaleText, type FeatureLocaleText } from './localeText';
import type { DEFAULT_MULTI_RANGE_SELECTION_LOCALE_TEXT } from './localeTextFeatures';
import type { SelectionAggregatePart, SelectionAggregateTarget } from './selectionAggregates';

// 両端を含む区間(start <= end)。
export type RangeRun = readonly [start: number, end: number];

// 表の長方形(両端を含む index)。
export type RangeRect = { r0: number; r1: number; c0: number; c1: number };

// 重ならない帯: 行 r0〜r1 で選んだ列の区間(左から、重ならない)。
export type RangeBand = { r0: number; r1: number; cols: readonly RangeRun[] };

// コピー・エクスポートのつなぎ方(行と列の区間を順に並べた表)。
export type RangeJoinPlan = { rowRuns: readonly RangeRun[]; colRuns: readonly RangeRun[] };

// 押したイベントが範囲を足す操作か: 'add' = 足す(Windows / Linux は Ctrl、Mac は ⌘)。'menu' = Mac の Ctrl + クリック
//   (右クリックと同じで、ポインタは選択を変えない = 右クリックのメニューが足した範囲のまま開く)。ほかは undefined。
export const classifyRangeClick = (event: {
  ctrlKey?: boolean | undefined;
  metaKey?: boolean | undefined;
}): 'add' | 'menu' | undefined =>
  isMacPlatform() ? (event.metaKey === true ? 'add' : event.ctrlKey === true ? 'menu' : undefined) : event.ctrlKey === true ? 'add' : undefined;

// 範囲を表の長方形へ直します(行・列の数で詰める。表に入らなければ null)。rowStart = 列の範囲の最初の行(ページ送りの表で
//   通し番号の範囲を数える下部バーはページの最初の行。ほかは 0)。
export const toRangeRect = (
  range: NonNullable<GridSelection>,
  rowCount: number,
  colCount: number,
  rowStart = 0,
): RangeRect | null => {
  let r0 = rowStart;
  let r1 = rowCount - 1;
  let c0 = 0;
  let c1 = colCount - 1;
  if (range.type === 'cell') {
    const { start, end } = range.range;
    r0 = Math.min(start.row, end.row);
    r1 = Math.min(Math.max(start.row, end.row), rowCount - 1);
    c0 = Math.min(start.col, end.col);
    c1 = Math.min(Math.max(start.col, end.col), colCount - 1);
  } else if (range.type === 'row') {
    r0 = Math.min(range.startRow, range.endRow);
    r1 = Math.min(Math.max(range.startRow, range.endRow), rowCount - 1);
  } else {
    c0 = Math.min(range.startCol, range.endCol);
    c1 = Math.min(Math.max(range.startCol, range.endCol), colCount - 1);
  }
  return r0 > r1 || c0 > c1 || r0 < 0 || c0 < 0 ? null : { r0, r1, c0, c1 };
};

export const toRangeRects = (
  ranges: readonly NonNullable<GridSelection>[],
  rowCount: number,
  colCount: number,
  rowStart = 0,
): RangeRect[] => {
  const rects: RangeRect[] = [];
  for (const range of ranges) {
    const rect = toRangeRect(range, rowCount, colCount, rowStart);
    if (rect !== null) {
      rects.push(rect);
    }
  }
  return rects;
};

// 区間を並べてつなげます(重なる・隣り合う区間は 1 つに)。
export const mergeRuns = (runs: readonly RangeRun[]): RangeRun[] => {
  const sorted = [...runs].sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const [start, end] of sorted) {
    const last = merged[merged.length - 1];
    if (last !== undefined && start <= last[1] + 1) {
      last[1] = Math.max(last[1], end);
    } else {
      merged.push([start, end]);
    }
  }
  return merged;
};

const sameRuns = (a: readonly RangeRun[], b: readonly RangeRun[]): boolean =>
  a.length === b.length && a.every((run, index) => run[0] === b[index]![0] && run[1] === b[index]![1]);

// 重ならない帯へ分けます(行の境で区切り、帯ごとにかかる長方形の列の区間を合わせる。同じ列の隣り合う帯は 1 つに)。
export const splitRangesIntoBands = (rects: readonly RangeRect[]): RangeBand[] => {
  const edges = new Set<number>();
  for (const rect of rects) {
    edges.add(rect.r0);
    edges.add(rect.r1 + 1);
  }
  const sortedEdges = [...edges].sort((a, b) => a - b);
  const bands: RangeBand[] = [];
  for (let index = 0; index < sortedEdges.length - 1; index += 1) {
    const r0 = sortedEdges[index]!;
    const r1 = sortedEdges[index + 1]! - 1;
    const runs: RangeRun[] = [];
    for (const rect of rects) {
      if (rect.r0 <= r0 && rect.r1 >= r1) {
        runs.push([rect.c0, rect.c1]);
      }
    }
    if (runs.length === 0) {
      continue;
    }
    const cols = mergeRuns(runs);
    const last = bands[bands.length - 1];
    if (last !== undefined && last.r1 === r0 - 1 && sameRuns(last.cols, cols)) {
      bands[bands.length - 1] = { r0: last.r0, r1, cols: last.cols };
    } else {
      bands.push({ r0, r1, cols });
    }
  }
  return bands;
};

// 行 row の帯(無ければ undefined。帯は行の順なので二分探索)。
export const findRangeBand = (bands: readonly RangeBand[], row: number): RangeBand | undefined => {
  let lo = 0;
  let hi = bands.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const band = bands[mid]!;
    if (row < band.r0) {
      hi = mid - 1;
    } else if (row > band.r1) {
      lo = mid + 1;
    } else {
      return band;
    }
  }
  return undefined;
};

export const isInRuns = (runs: readonly RangeRun[], index: number): boolean =>
  runs.some(([start, end]) => index >= start && index <= end);

// 描くセルの印の引き方(範囲が 2 つ以上のとき。描き方の層が行ごとに読む)。
export type SelectionRangesLookup = {
  // 行 row で選んだ列の区間(すべての範囲の和。どの範囲にも入らなければ undefined)。帯ごとに同じ配列(描いた行を描き直さない)。
  colsAt: (row: number) => readonly RangeRun[] | undefined;
  // 行の範囲(type 'row')に入る行か(行番号の色。今の 1 つの範囲と同じく行の範囲だけ)。
  rowSelectedAt: (row: number) => boolean;
  // 列の範囲(type 'col')に入る列の区間(列見出しの色。今の 1 つの範囲と同じく列の範囲だけ)。
  columnRuns: readonly RangeRun[];
};

const runOf = (a: number, b: number): RangeRun => [Math.min(a, b), Math.max(a, b)];

export const createSelectionRangesLookup = (
  ranges: readonly NonNullable<GridSelection>[],
  rowCount: number,
  colCount: number,
): SelectionRangesLookup => {
  const bands = splitRangesIntoBands(toRangeRects(ranges, rowCount, colCount));
  const rowRuns = mergeRuns(ranges.flatMap((range) => (range.type === 'row' ? [runOf(range.startRow, range.endRow)] : [])));
  const columnRuns = mergeRuns(ranges.flatMap((range) => (range.type === 'col' ? [runOf(range.startCol, range.endCol)] : [])));
  return {
    colsAt: (row) => findRangeBand(bands, row)?.cols,
    rowSelectedAt: (row) => isInRuns(rowRuns, row),
    columnRuns,
  };
};

// コピー・エクスポートのつなぎ方(つなげなければ null)。範囲が 1 つならその範囲。
export const planRangeJoin = (
  ranges: readonly NonNullable<GridSelection>[],
  rowCount: number,
  colCount: number,
): RangeJoinPlan | null => {
  const rects = toRangeRects(ranges, rowCount, colCount);
  const first = rects[0];
  if (first === undefined) {
    return null;
  }
  if (rects.length === 1) {
    return { rowRuns: [[first.r0, first.r1]], colRuns: [[first.c0, first.c1]] };
  }
  // 同じ行: 左から列をつなぐ。同じ列: 上から行をつなぐ。どちらも重なったらつなげない。
  const sameRows = rects.every((rect) => rect.r0 === first.r0 && rect.r1 === first.r1);
  const sameCols = rects.every((rect) => rect.c0 === first.c0 && rect.c1 === first.c1);
  if (!sameRows && !sameCols) {
    return null;
  }
  const runs: RangeRun[] = rects
    .map((rect): RangeRun => (sameRows ? [rect.c0, rect.c1] : [rect.r0, rect.r1]))
    .sort((a, b) => a[0] - b[0]);
  for (let index = 1; index < runs.length; index += 1) {
    if (runs[index]![0] <= runs[index - 1]![1]) {
      return null;
    }
  }
  return sameRows
    ? { rowRuns: [[first.r0, first.r1]], colRuns: runs }
    : { rowRuns: runs, colRuns: [[first.c0, first.c1]] };
};

// 区間の行(または列)を順に呼びます。
export const forEachInRuns = (runs: readonly RangeRun[], visit: (index: number) => void): void => {
  for (const [start, end] of runs) {
    for (let index = start; index <= end; index += 1) {
      visit(index);
    }
  }
};

export const countInRuns = (runs: readonly RangeRun[]): number =>
  runs.reduce((sum, [start, end]) => sum + end - start + 1, 0);

// つなぎ方の列(合成列を除く前の、表の並びの列)。
export const pickJoinColumns = <C,>(columns: readonly C[], colRuns: readonly RangeRun[]): C[] => {
  const picked: C[] = [];
  forEachInRuns(colRuns, (index) => {
    const column = columns[index];
    if (column !== undefined) {
      picked.push(column);
    }
  });
  return picked;
};

// 下部バーの範囲の文: 足した順に 3 つまで「, 」でつなぎ、残りは「ほか {count}」(more)。
export const formatSelectionRangesLabel = (labels: readonly string[], more: (count: number) => string): string =>
  labels.length <= 3 ? labels.join(', ') : `${labels.slice(0, 3).join(', ')} ${more(labels.length - 3)}`;

// 下部バーの数(すべての範囲の和。重なったセルは 1 回)。countRows = 行の区間の行の数(ラベル行を数えない)。合成列は数えません。
export const summarizeSelectionRanges = <T,>(
  bands: readonly RangeBand[],
  columns: readonly GridColumn<T>[],
  countRows: (startRow: number, endRow: number) => number,
): SpreadsheetGridSelectionStats => {
  const countColumns = (runs: readonly RangeRun[]): number => {
    let count = 0;
    forEachInRuns(runs, (index) => {
      const column = columns[index];
      if (column !== undefined && !isSyntheticColumnKey(column.key)) {
        count += 1;
      }
    });
    return count;
  };
  let cells = 0;
  const rowRuns: RangeRun[] = [];
  const colRuns: RangeRun[] = [];
  for (const band of bands) {
    cells += countRows(band.r0, band.r1) * countColumns(band.cols);
    rowRuns.push([band.r0, band.r1]);
    colRuns.push(...band.cols);
  }
  return {
    selectedCellCount: cells,
    selectedRowCount: mergeRuns(rowRuns).reduce((sum, [start, end]) => sum + countRows(start, end), 0),
    selectedColumnCount: countColumns(mergeRuns(colRuns)),
  };
};

// 下部バーの範囲の文字と数(buildGridDerivedSummary の ranges)。
export type SelectionRangesBarSummary = { label: string; stats: SpreadsheetGridSelectionStats };

// 下部バーの範囲の文字(最初の 3 つ + 「ほか N」)と数(すべての範囲の和)。rowCount / colCount = 今の並びの行・列の数
//   (行の範囲・列の範囲を長方形へ直す)。rowStart = 列の範囲の最初の行(ページ送りの表はページの最初の通し番号 = 列の範囲は
//   そのページの行だけを数える。集計・コピーと同じ)。範囲が 1 つ以下なら null(本体の 1 つの範囲の文字のまま)。
export const summarizeSelectionRangesForBar = <T,>(
  ranges: readonly NonNullable<GridSelection>[],
  visibleColumns: readonly GridColumn<T>[],
  rowCount: number,
  toColumnName: GridColumnNamer,
  rowNumberer: GridRowNumberer,
  texts: FeatureLocaleText<typeof DEFAULT_MULTI_RANGE_SELECTION_LOCALE_TEXT>,
  rowStart = 0,
): SelectionRangesBarSummary | null => {
  if (ranges.length < 2) {
    return null;
  }
  const bands = splitRangesIntoBands(toRangeRects(ranges, rowCount, visibleColumns.length, rowStart));
  const labels = ranges.map((range) => formatGridSelectionLabel(range, toColumnName, rowNumberer, texts));
  return {
    label: formatSelectionRangesLabel(labels, (count) => formatLocaleText(texts.selectionMore, { count })),
    stats: summarizeSelectionRanges(bands, visibleColumns, (startRow, endRow) => rowNumberer.countRows(startRow, endRow)),
  };
};

// 選択範囲の集計の対象(すべての範囲の和の帯。重なったセルは 1 回)。データ列のセルが 2 つ未満なら null(集計しない)。
export const toRangesAggregateTarget = <T,>(
  bands: readonly RangeBand[],
  columns: readonly GridColumn<T>[],
): SelectionAggregateTarget<T> | null => {
  const parts: SelectionAggregatePart<T>[] = [];
  let offset = 0;
  let cells = 0;
  for (const band of bands) {
    const partColumns: GridColumn<T>[] = [];
    forEachInRuns(band.cols, (index) => {
      const column = columns[index];
      if (column !== undefined && !isSyntheticColumnKey(column.key)) {
        partColumns.push(column);
      }
    });
    if (partColumns.length === 0) {
      continue;
    }
    const rows = band.r1 - band.r0 + 1;
    parts.push({ startRow: band.r0, endRow: band.r1, columns: partColumns, offset });
    offset += rows;
    cells += rows * partColumns.length;
  }
  const first = parts[0];
  const last = parts[parts.length - 1];
  return first === undefined || last === undefined || cells < 2
    ? null
    : { startRow: first.startRow, endRow: last.endRow, columns: [], parts };
};