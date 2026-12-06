// 追加(1.16.0 / セルの結合): 結合を描く行ごとの描き方です(機能 cellSpan の部品。React 版・Solid 版で共通。React 非依存)。
//   - 結合は左上の行(縦の結合)・左の列(横の結合)のセルで、結合ぶんの高さと幅で描き、隠れたセルは描きません。
//   - 縦の結合の高さは描画窓(仮想化の窓)の中で切ります(窓の外の行は描かれていない)。左上の行が窓より上にあるときは、その行を
//     「左上の行」として結合の列だけ窓の一番上の位置に描きます(ghosts。値・選択・アクティブセルは左上の行のもの)。
//   - 横の結合の左の列が中央のペインの横の窓の外にあるときは、その列を足して描きます(centerExtras)。
//   - 行ごとの答えは中身が同じなら同じオブジェクトを返します(行の memo を壊さない)。
import type { CellCoord } from '../model/gridTypes.unbound';
import type { CellSpanIndex, CellSpanRect } from './cellSpans';
import type { ColumnPane, GridPaneLayout, PaneColumnEntry } from './geometry';
import type { RowMetrics } from './verticalGeometry';

/** 結合の左上のセルの描き方。 */
export type CellSpanCellDraw = {
  // 結合の行と列の数(窓で切る前。aria-rowspan / aria-colspan と data-ssg-row-span / data-ssg-col-span)。
  rowSpan: number;
  colSpan: number;
  // 描く幅と高さ(px。高さは窓の中で切ったもの)。
  width: number;
  height: number;
  // 縦の結合か(中身を上に留める)。
  vertical: boolean;
};

/** 1 つの行の結合の描き方(結合の無い行は undefined)。 */
export type RowCellSpans<T> = {
  // 結合の左上のセル(列の番号 → 描き方)。
  readonly cells: ReadonlyMap<number, CellSpanCellDraw>;
  // 結合に隠れて描かないセル(列の番号)。
  readonly hidden: ReadonlySet<number>;
  // 縦の結合を描く行か(行を top で置き、下の行に重ねる)。
  readonly host: boolean;
  // 中央のペインで足して描く列(横の結合の左の列が横の窓の外)。
  readonly centerExtras: readonly PaneColumnEntry<T>[];
};

/** 窓より上に左上がある縦の結合(左上の行と、描く列)。 */
export type CellSpanGhostRow = { row: number; cols: ReadonlySet<number> };

export type CellSpanLayout<T> = {
  readonly active: boolean;
  // 描画窓の一番上の行(ghosts を描く位置)。
  readonly windowFirstRow: number;
  forRow: (row: number) => RowCellSpans<T> | undefined;
  readonly ghosts: readonly CellSpanGhostRow[];
  // セルを描いているか(アクティブセルの aria-activedescendant。窓より上の左上・足した列も描いている)。
  drawsCell: (cell: CellCoord) => boolean;
};

export type CellSpanLayoutInputs<T> = {
  index: CellSpanIndex;
  windowFirstRow: number;
  windowLastRow: number;
  rowMetrics: Pick<RowMetrics, 'rowTop' | 'cellHeight'>;
  paneLayout: GridPaneLayout<T>;
  // 中央のペインで描いている列(横の仮想化の窓)。
  centerRenderEntries: readonly PaneColumnEntry<T>[];
};

export const INERT_CELL_SPAN_LAYOUT: CellSpanLayout<never> = {
  active: false,
  windowFirstRow: 0,
  forRow: () => undefined,
  ghosts: [],
  drawsCell: () => false,
};

type ColumnLookup<T> = { pane: ColumnPane; entry: PaneColumnEntry<T> };

const EMPTY_HIDDEN: ReadonlySet<number> = /* @__PURE__ */ new Set();

// 結合の描く幅(左の列の左端から右の列の右端まで。どちらも同じペイン)。
const spanWidth = <T,>(columns: ReadonlyMap<number, ColumnLookup<T>>, span: CellSpanRect): number => {
  const left = columns.get(span.left)?.entry;
  const right = columns.get(span.right)?.entry;
  return left && right ? right.paneLocalEnd - left.paneLocalStart : (left?.paneLocalSize ?? 0);
};

export const createCellSpanLayoutResolver = <T,>() => {
  let lastPaneLayout: GridPaneLayout<T> | null = null;
  let columns = new Map<number, ColumnLookup<T>>();
  // 前の答え(行 → 署名と答え)。同じ署名なら同じオブジェクトを返す。
  let previous = new Map<number, { key: string; value: RowCellSpans<T> }>();

  return (inputs: CellSpanLayoutInputs<T>): CellSpanLayout<T> => {
    const { index, windowFirstRow, windowLastRow, rowMetrics, paneLayout, centerRenderEntries } = inputs;
    if (!index.active || windowLastRow < windowFirstRow) {
      previous = new Map();
      return INERT_CELL_SPAN_LAYOUT as unknown as CellSpanLayout<T>;
    }
    if (paneLayout !== lastPaneLayout) {
      lastPaneLayout = paneLayout;
      columns = new Map();
      // 変更(1.16.0 の別視点のレビュー): 列の幅や位置が変わったら前の答えを使わない(足した列 centerExtras の位置が古いまま
      //   残っていた。署名は列の番号だけで、位置を含まない)。
      previous = new Map();
      for (const pane of ['left', 'center', 'right'] as const) {
        for (const entry of paneLayout[pane].entries) {
          columns.set(entry.logicalIndex, { pane, entry });
        }
      }
    }
    // 描いている列(左・右のペインはすべて、中央は横の窓)。
    const renderedCols: number[] = [];
    for (const entry of paneLayout.left.entries) {
      renderedCols.push(entry.logicalIndex);
    }
    const centerRendered = new Set<number>();
    for (const entry of centerRenderEntries) {
      renderedCols.push(entry.logicalIndex);
      centerRendered.add(entry.logicalIndex);
    }
    for (const entry of paneLayout.right.entries) {
      renderedCols.push(entry.logicalIndex);
    }
    const isRendered = (col: number): boolean => columns.get(col)?.pane !== 'center' || centerRendered.has(col);

    const verticalHeight = (span: CellSpanRect, row: number): number => {
      const start = Math.max(row, windowFirstRow);
      const end = Math.min(span.bottom, windowLastRow);
      return end < start ? rowMetrics.cellHeight(row) : rowMetrics.rowTop(end) + rowMetrics.cellHeight(end) - rowMetrics.rowTop(start);
    };

    // 窓より上に左上がある縦の結合(窓の一番上の行で見つける)。
    const ghostCols = new Map<number, Set<number>>();
    for (const col of renderedCols) {
      const span = index.getSpan(windowFirstRow, col);
      if (span !== null && span.left === span.right && span.top < windowFirstRow) {
        let cols = ghostCols.get(span.top);
        if (cols === undefined) {
          cols = new Set();
          ghostCols.set(span.top, cols);
        }
        cols.add(col);
      }
    }
    const ghosts: CellSpanGhostRow[] = [...ghostCols.entries()]
      .sort((left, right) => left[0] - right[0])
      .map(([row, cols]) => ({ row, cols }));

    // 前の描画の答え(同じ署名なら同じオブジェクト)と、今回の答え(次の描画で引く)。
    const carried = previous;
    const next = new Map<number, { key: string; value: RowCellSpans<T> }>();
    previous = next;
    const computed = new Map<number, RowCellSpans<T> | undefined>();
    const remember = (
      row: number,
      cells: Map<number, CellSpanCellDraw>,
      hidden: Set<number>,
      host: boolean,
      extras: PaneColumnEntry<T>[],
    ): RowCellSpans<T> => {
      let key = host ? 'h' : '';
      for (const [col, draw] of cells) {
        key += `|${col}:${draw.rowSpan}:${draw.colSpan}:${draw.width}:${draw.height}`;
      }
      key += '/';
      for (const col of hidden) {
        key += `${col},`;
      }
      key += '/';
      for (const entry of extras) {
        key += `${entry.logicalIndex},`;
      }
      const old = carried.get(row);
      if (old !== undefined && old.key === key) {
        next.set(row, old);
        return old.value;
      }
      const value: RowCellSpans<T> = { cells, hidden: hidden.size > 0 ? hidden : EMPTY_HIDDEN, host, centerExtras: extras };
      next.set(row, { key, value });
      return value;
    };

    const compute = (row: number): RowCellSpans<T> | undefined => {
      const cells = new Map<number, CellSpanCellDraw>();
      const hidden = new Set<number>();
      const extras: PaneColumnEntry<T>[] = [];
      let host = false;
      if (row < windowFirstRow) {
        // 窓より上の左上の行: 縦の結合の列だけ(窓の一番上から描く)。
        const cols = ghostCols.get(row);
        if (cols === undefined) {
          return undefined;
        }
        for (const col of cols) {
          const span = index.getSpan(row, col);
          if (span !== null) {
            cells.set(col, {
              rowSpan: span.bottom - span.top + 1,
              colSpan: 1,
              width: spanWidth(columns, span),
              height: verticalHeight(span, windowFirstRow),
              vertical: true,
            });
          }
        }
        return cells.size > 0 ? remember(row, cells, hidden, true, extras) : undefined;
      }
      for (const col of renderedCols) {
        const span = index.getSpan(row, col);
        if (span === null) {
          continue;
        }
        if (span.left === span.right) {
          // 縦の結合: 左上の行で描き、ほかの行は描かない(窓より上に左上があれば ghosts が描く)。
          if (span.top === row) {
            cells.set(col, {
              rowSpan: span.bottom - span.top + 1,
              colSpan: 1,
              width: spanWidth(columns, span),
              height: verticalHeight(span, row),
              vertical: true,
            });
            host = true;
          } else {
            hidden.add(col);
          }
          continue;
        }
        // 横の結合: 左の列で描き、右の列は描かない。左の列が横の窓の外なら足す。
        if (col !== span.left) {
          hidden.add(col);
          if (isRendered(span.left) || cells.has(span.left)) {
            continue;
          }
          const lookup = columns.get(span.left);
          if (lookup === undefined) {
            continue;
          }
          extras.push(lookup.entry);
        }
        if (!cells.has(span.left)) {
          cells.set(span.left, {
            rowSpan: 1,
            colSpan: span.right - span.left + 1,
            width: spanWidth(columns, span),
            height: rowMetrics.cellHeight(row),
            vertical: false,
          });
        }
      }
      if (cells.size === 0 && hidden.size === 0) {
        return undefined;
      }
      extras.sort((left, right) => left.logicalIndex - right.logicalIndex);
      return remember(row, cells, hidden, host, extras);
    };

    const forRow = (row: number): RowCellSpans<T> | undefined => {
      if (computed.has(row)) {
        return computed.get(row);
      }
      const value = row > windowLastRow ? undefined : compute(row);
      computed.set(row, value);
      return value;
    };

    const layout: CellSpanLayout<T> = {
      active: true,
      windowFirstRow,
      forRow,
      ghosts,
      drawsCell: (cell) => {
        if (cell.row < windowFirstRow) {
          return ghostCols.get(cell.row)?.has(cell.col) === true;
        }
        return cell.row <= windowLastRow && forRow(cell.row)?.cells.has(cell.col) === true;
      },
    };
    return layout;
  };
};

// 結合を含むセルの矩形(アクティブセルの枠と選択の枠。縦の結合は窓の中で切る)。結合が無ければ null。
export const resolveCellSpanPlacement = <T,>(
  index: CellSpanIndex,
  cell: CellCoord | null,
  paneLayout: GridPaneLayout<T>,
  rowMetrics: Pick<RowMetrics, 'rowTop' | 'cellHeight'>,
  windowFirstRow: number,
  windowLastRow: number,
): { span: CellSpanRect; top: number; height: number; left: number; width: number } | null => {
  if (cell === null || !index.active) {
    return null;
  }
  const span = index.getSpan(cell.row, cell.col);
  if (span === null) {
    return null;
  }
  let leftEntry: PaneColumnEntry<T> | undefined;
  let rightEntry: PaneColumnEntry<T> | undefined;
  for (const pane of ['left', 'center', 'right'] as const) {
    for (const entry of paneLayout[pane].entries) {
      if (entry.logicalIndex === span.left) {
        leftEntry = entry;
      }
      if (entry.logicalIndex === span.right) {
        rightEntry = entry;
      }
    }
  }
  if (!leftEntry || !rightEntry) {
    return null;
  }
  const start = Math.max(span.top, Math.min(windowFirstRow, span.bottom));
  const end = Math.max(start, Math.min(span.bottom, Math.max(windowLastRow, span.top)));
  const top = rowMetrics.rowTop(start);
  return {
    span,
    top,
    height: rowMetrics.rowTop(end) + rowMetrics.cellHeight(end) - top,
    left: leftEntry.paneLocalStart,
    width: rightEntry.paneLocalEnd - leftEntry.paneLocalStart,
  };
};
