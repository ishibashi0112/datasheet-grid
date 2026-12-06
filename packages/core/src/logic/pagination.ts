// 追加(1.15.0 / ページ送り): ページ送り(pagination)の純ロジックです(React 非依存)。
//   - 区切り方: 絞り込み・並べ替え・グループやツリーの開閉の後の見た目の行を pageSize ごとに区切ります(グループ行・ラベル行・差分の
//     表示の削除の行も 1 行と数える)。1 ページの中は今までどおり仮想スクロールです。
//   - グリッドの中は「今のページだけの行モデル」(wrapRowModelForPage)で動きます(キー操作・選択・仮想スクロール・貼り付けの範囲が
//     そのままページの中に収まる)。公開の座標(ハンドル・通知・renderCell の ctx・aria-rowindex・行番号)は全ページの通し番号で、
//     ページの行モデルの pageStart を足して出します(toAbsoluteRow)。
import type { GridPageInfo, GridPaginationOptions, GridSelection, GridUiState, RowModel } from '../model/gridTypes.unbound';

// 1 ページの行の数の既定(AG Grid と MUI X の既定は 100。見本の A で決めた 50 にしています)と、「表示件数」の既定の選択肢。
export const DEFAULT_PAGE_SIZE = 50;
export const DEFAULT_PAGE_SIZE_OPTIONS: readonly number[] = [20, 50, 100];

export type ResolvedPaginationOptions = {
  // pagination.pageSize(正の整数に直した値。無ければ既定 50)。
  pageSize: number;
  // 「表示件数」の選択肢(false / autoPageSize は空 = 出さない)。
  pageSizeOptions: readonly number[];
  autoPageSize: boolean;
};

// 正の整数に直します(小数は切り捨て、1 未満・数でないものは fallback)。
export const normalizePageSize = (value: unknown, fallback: number): number => {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  const size = Math.floor(value);
  return size >= 1 ? size : fallback;
};

// pagination prop を解決します(false / undefined は null = ページ送りなし)。
export const resolvePaginationOptions = (
  pagination: boolean | GridPaginationOptions | null | undefined,
): ResolvedPaginationOptions | null => {
  if (pagination === undefined || pagination === null || pagination === false) {
    return null;
  }
  const options: GridPaginationOptions = pagination === true ? {} : pagination;
  const pageSize = normalizePageSize(options.pageSize, DEFAULT_PAGE_SIZE);
  const autoPageSize = options.autoPageSize === true;
  const rawOptions = options.pageSizeOptions;
  let pageSizeOptions: readonly number[];
  if (autoPageSize || rawOptions === false) {
    pageSizeOptions = [];
  } else {
    const source = rawOptions ?? DEFAULT_PAGE_SIZE_OPTIONS;
    // 正の整数だけを小さい順に、重ねずに並べます。
    const unique = new Set<number>();
    for (const value of source) {
      const size = normalizePageSize(value, 0);
      if (size > 0) {
        unique.add(size);
      }
    }
    pageSizeOptions = [...unique].sort((a, b) => a - b);
  }
  return { pageSize, pageSizeOptions, autoPageSize };
};

// 今のページ(GridPageInfo)+ このページの行の数(count)。
export type PageWindow = GridPageInfo & {
  count: number;
};

// 行の数・ページ・1 ページの行の数から今のページを決めます(ページは範囲の中へ寄せる。行が無いときもページは 1 つ)。
export const resolvePageWindow = (rowCount: number, page: number, pageSize: number): PageWindow => {
  const size = normalizePageSize(pageSize, DEFAULT_PAGE_SIZE);
  const rows = Math.max(0, Math.floor(rowCount));
  const pageCount = Math.max(1, Math.ceil(rows / size));
  const requested = Number.isFinite(page) ? Math.floor(page) : 0;
  const current = Math.min(Math.max(requested, 0), pageCount - 1);
  const firstRow = current * size;
  return {
    page: current,
    pageCount,
    pageSize: size,
    rowCount: rows,
    firstRow,
    count: Math.max(0, Math.min(size, rows - firstRow)),
  };
};

// 公開の形(count を落とす)。
export const toGridPageInfo = (window: PageWindow): GridPageInfo => ({
  page: window.page,
  pageCount: window.pageCount,
  pageSize: window.pageSize,
  rowCount: window.rowCount,
  firstRow: window.firstRow,
});

export const isSamePageWindow = (a: PageWindow | null, b: PageWindow | null): boolean =>
  a === b ||
  (a !== null &&
    b !== null &&
    a.page === b.page &&
    a.pageCount === b.pageCount &&
    a.pageSize === b.pageSize &&
    a.rowCount === b.rowCount &&
    a.firstRow === b.firstRow &&
    a.count === b.count);

// 区切る前の行モデルを今のページだけの行モデルにします(番号はページの中の番号。範囲の外は undefined = 今までの OOB の契約)。
//   newRow は包みません(入力行はページの包みの後に重ねる)。pageStart にこのページの先頭の行の番号を入れます。
export const wrapRowModelForPage = <T,>(base: RowModel<T>, window: PageWindow): RowModel<T> => {
  const start = window.firstRow;
  const count = window.count;
  const inPage = (viewIndex: number) => viewIndex >= 0 && viewIndex < count;
  const optional = <V,>(read: ((viewIndex: number) => V | undefined) | undefined) =>
    read === undefined ? undefined : (viewIndex: number): V | undefined => (inPage(viewIndex) ? read(start + viewIndex) : undefined);
  return {
    getRowCount: () => count,
    getRow: (viewIndex) => (inPage(viewIndex) ? base.getRow(start + viewIndex) : (undefined as unknown as T)),
    getSourceIndex: (viewIndex) =>
      inPage(viewIndex) ? base.getSourceIndex(start + viewIndex) : (undefined as unknown as number),
    getRowKey: (viewIndex) => base.getRowKey(start + viewIndex),
    getGroupRow: optional(base.getGroupRow),
    getLabelRow: optional(base.getLabelRow),
    getTreeRow: optional(base.getTreeRow),
    getRemovedRow: optional(base.getRemovedRow),
    pageStart: start,
  };
};

// ページの中の番号 → 全ページの通し番号(ページ送りが無い行モデルはそのまま)。
export const toAbsoluteRow = (rowModel: { readonly pageStart?: number | undefined }, row: number): number =>
  row + (rowModel.pageStart ?? 0);

// ページのボタンの並び(0 始まりのページ番号。null = 「…」)。MUI の Pagination と同じく、端の 1 つ・今のページの前後 1 つを出し、
//   ページが 7 つより多いときはいつも 7 つの枠にします(押すたびにボタンの位置がずれないように)。
export const resolvePagerItems = (page: number, pageCount: number): (number | null)[] => {
  const count = Math.max(1, Math.floor(pageCount));
  const current = Math.min(Math.max(Math.floor(page), 0), count - 1);
  if (count <= 7) {
    return Array.from({ length: count }, (_, index) => index);
  }
  const last = count - 1;
  if (current <= 3) {
    return [0, 1, 2, 3, 4, null, last];
  }
  if (current >= last - 3) {
    return [0, null, last - 4, last - 3, last - 2, last - 1, last];
  }
  return [0, null, current - 1, current, current + 1, null, last];
};

// 自動のページの大きさ(本体の見える高さに収まる行の数。少なくとも 1)。高さが決まらない間は null。
export const resolveAutoPageSize = (bodyHeight: number, rowHeight: number): number | null => {
  if (!(bodyHeight > 0) || !(rowHeight > 0)) {
    return null;
  }
  return Math.max(1, Math.floor(bodyHeight / rowHeight));
};

// 読み込み中の骨組みの行の数(本体の見える高さ ÷ 行の高さを切り上げ。高さが決まらない間は 10 行)。
export const LOADING_PLACEHOLDER_FALLBACK_ROWS = 10;
export const resolveLoadingPlaceholderRows = (bodyHeight: number, rowHeight: number): number => {
  if (!(bodyHeight > 0) || !(rowHeight > 0)) {
    return LOADING_PLACEHOLDER_FALLBACK_ROWS;
  }
  return Math.max(1, Math.ceil(bodyHeight / rowHeight));
};

// 選択の行(アクティブセル・セルの範囲・行の範囲)を delta だけずらします。rowCount を渡すと [0, rowCount - 1] へ寄せます(0 行なら
//   寄せない)。ツリーデータの開閉の付け替え(全部の行の番号で動く)の前後に、ページの中の番号と通し番号を行き来するのに使います。
export const shiftSelectionRows = <S extends Pick<GridUiState, 'activeCell' | 'selection'>>(
  state: S,
  delta: number,
  rowCount?: number,
): S => {
  const clamp = (row: number) => {
    const shifted = row + delta;
    return rowCount === undefined || rowCount <= 0 ? shifted : Math.min(Math.max(shifted, 0), rowCount - 1);
  };
  const { activeCell, selection } = state;
  const nextActive = activeCell === null ? null : { ...activeCell, row: clamp(activeCell.row) };
  let nextSelection: GridSelection = selection;
  if (selection?.type === 'cell') {
    nextSelection = {
      type: 'cell',
      range: {
        start: { ...selection.range.start, row: clamp(selection.range.start.row) },
        end: { ...selection.range.end, row: clamp(selection.range.end.row) },
      },
    };
  } else if (selection?.type === 'row') {
    nextSelection = { type: 'row', startRow: clamp(selection.startRow), endRow: clamp(selection.endRow) };
  }
  const sameActive = activeCell === null || nextActive?.row === activeCell.row;
  const sameSelection =
    nextSelection === selection ||
    (nextSelection?.type === 'cell' &&
      selection?.type === 'cell' &&
      nextSelection.range.start.row === selection.range.start.row &&
      nextSelection.range.end.row === selection.range.end.row) ||
    (nextSelection?.type === 'row' &&
      selection?.type === 'row' &&
      nextSelection.startRow === selection.startRow &&
      nextSelection.endRow === selection.endRow);
  if (sameActive && sameSelection) {
    return state;
  }
  return { ...state, activeCell: nextActive, selection: nextSelection };
};

// 保存した状態(initialState / applyState)のページ(0 以上の整数。ほかは 0)と 1 ページの行の数(1 以上の整数。ほかは undefined)。
export const normalizeStatePage = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
export const normalizeStatePageSize = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) && value >= 1 ? Math.floor(value) : undefined;
