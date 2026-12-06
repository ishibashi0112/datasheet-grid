// 追加(1.15.0 / ページ送り): ページ送り(pagination)の純ロジックです(React 非依存)。
//   - 区切り方: 絞り込み・並べ替え・グループやツリーの開閉の後の見た目の行を pageSize ごとに区切ります(グループ行・ラベル行・差分の
//     表示の削除の行も 1 行と数える)。1 ページの中は今までどおり仮想スクロールです。
//   - グリッドの中は「今のページだけの行モデル」(wrapRowModelForPage)で動きます(キー操作・選択・仮想スクロール・貼り付けの範囲が
//     そのままページの中に収まる)。公開の座標(ハンドル・通知・renderCell の ctx・aria-rowindex・行番号)は全ページの通し番号で、
//     ページの行モデルの pageStart を足して出します(toAbsoluteRow)。
import type { GridPageInfo, GridPaginationOptions, GridRowKey, GridSelection, GridUiState, RowModel } from '../model/gridTypes.unbound';
import type { LabelDisplay, StickyLabelMetrics, StickyLabelResolution } from './labelRows';
import { formatLocaleText } from './localeTextFilters';
import type { FeatureLocaleText } from './localeText';
import type { DEFAULT_PAGINATION_LOCALE_TEXT } from './localeTextFeatures';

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
  // 追加(1.15.0 のレビュー): autoPageSize の大きさがまだ決まらない間の仮のページ(pagination.pageSize で区切る)。仮のページから
  //   決まったページへ移るときは onPageChange / onStateChange を呼ばず、ページも動かしません(最初の描画の後の測り)。
  provisional?: true | undefined;
  // 追加(1.15.0 の実アプリの点検 PG1-04 ほか): 行が 0 のとき(読み込み前・すべて外れた)に store に残しているページ(見せるページは
  //   0 に寄せる)。状態(getState / onStateChange)と onPageChange はこのページで数えます(読み込みの間に initialState のページが
  //   0 と読めて、行が届いたときに onPageChange / onStateChange が呼ばれていた)。行があるとき・寄せたページと同じときは undefined。
  keptPage?: number | undefined;
};

// 状態と通知で数えるページ(行が 0 の間は store に残しているページ。ページ送りが無ければ undefined)。
export const resolveStatePage = (window: PageWindow | null | undefined): number | undefined =>
  window ? (window.keptPage ?? window.page) : undefined;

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
    a.count === b.count &&
    a.provisional === b.provisional &&
    a.keptPage === b.keptPage);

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
    // 変更(1.15.0 のレビュー): ページの外は undefined(次のページの行のキーを返さない)。
    getRowKey: (viewIndex) => (inPage(viewIndex) ? base.getRowKey(start + viewIndex) : (undefined as unknown as GridRowKey)),
    getGroupRow: optional(base.getGroupRow),
    getLabelRow: optional(base.getLabelRow),
    getTreeRow: optional(base.getTreeRow),
    getRemovedRow: optional(base.getRemovedRow),
    pageStart: start,
    pageHasMore: window.page < window.pageCount - 1,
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

// 通し番号の行の塊(検索と置換の「選んだ範囲だけ」の範囲など)を、ページの中の番号へずらしてページの外を切り落とします。
//   pageStart が 0 でページの行の数より外に出ないなら、渡した配列をそのまま返します。
export const shiftRowRunsToPage = <R extends { startRow: number; endRow: number }>(
  runs: readonly R[],
  pageStart: number,
  pageRowCount: number,
): readonly R[] => {
  if (pageStart === 0 && runs.every((run) => run.startRow >= 0 && run.endRow < pageRowCount)) {
    return runs;
  }
  const out: R[] = [];
  for (const run of runs) {
    const startRow = Math.max(run.startRow - pageStart, 0);
    const endRow = Math.min(run.endRow - pageStart, pageRowCount - 1);
    if (startRow <= endRow) {
      out.push({ ...run, startRow, endRow });
    }
  }
  return out;
};

// 「表示件数」の選ぶ欄の数(選択肢に今の大きさが無ければ足して小さい順に。pageSize: 25 と既定の [20, 50, 100] など)。
export const resolvePageSizeChoices = (options: readonly number[], current: number): readonly number[] =>
  options.length === 0 || options.includes(current) ? options : [...options, current].sort((a, b) => a - b);

// 「{from}–{to} / {total} 行」の値(1 始まり。行が無いときは null = pageRangeEmpty)。
export const resolvePageRangeValues = (
  info: Pick<GridPageInfo, 'firstRow' | 'pageSize' | 'rowCount'>,
): { from: number; to: number; total: number } | null =>
  info.rowCount <= 0
    ? null
    : {
        from: info.firstRow + 1,
        to: Math.min(info.firstRow + info.pageSize, info.rowCount),
        total: info.rowCount,
      };

// 追加(1.15.0 の実アプリの点検 PG2-04 / PG3-02): ページ送りの幅をページで変えないための見本の文字(行の範囲と「3 / 25」の
//   一番長い形 = 数字は等幅なので、どれも行の数・ページの数の桁にそろえた形)と、番号のボタンの桁(ページの数の桁)。
//   ページ送りの部品は、見本の文字を見えない形で重ねて幅を取ります。
export const resolvePagerSizerTexts = (
  info: Pick<GridPageInfo, 'pageCount' | 'rowCount'>,
  texts: Pick<FeatureLocaleText<typeof DEFAULT_PAGINATION_LOCALE_TEXT>, 'pageRange' | 'pageRangeEmpty' | 'pageOfPages'>,
): { range: string; status: string; digits: number } => {
  const pageCount = Math.max(1, Math.floor(info.pageCount));
  const total = Math.max(0, Math.floor(info.rowCount));
  return {
    range: total <= 0 ? texts.pageRangeEmpty : formatLocaleText(texts.pageRange, { from: total, to: total, total }),
    status: formatLocaleText(texts.pageOfPages, { page: pageCount, pageCount }),
    digits: String(pageCount).length,
  };
};

// 読み込み中で行が無い間に骨組みの行を描くための行モデル(count 行。行はどれも未ロード = getRow が undefined)。描く所(縦の
//   配置と本体の層)だけに渡し、選択・キー操作・件数は空の行モデルのままにします。
export const createLoadingPlaceholderRowModel = <T,>(count: number): RowModel<T> => ({
  getRowCount: () => count,
  getRow: () => undefined as unknown as T,
  getSourceIndex: () => undefined as unknown as number,
  getRowKey: (viewIndex) => viewIndex,
});

// ラベル行の表示(全部の行の番号)を今のページの中の番号にします(縦の配置のラベル行の高さに使う。ページの外のラベル行は除く)。
export const sliceLabelDisplayForPage = <T,>(
  display: LabelDisplay<T>,
  window: Pick<PageWindow, 'firstRow' | 'count'>,
): LabelDisplay<T> => {
  const start = window.firstRow;
  const end = start + window.count;
  const labels: LabelDisplay<T>['labels'] = [];
  const indexes: number[] = [];
  for (let k = 0; k < display.labelViewIndexes.length; k += 1) {
    const index = display.labelViewIndexes[k] ?? -1;
    if (index >= start && index < end) {
      const label = display.labels[k];
      if (label !== undefined) {
        labels.push(label);
        indexes.push(index - start);
      }
    }
  }
  return { displayOrder: display.displayOrder, labels, labelViewIndexes: Int32Array.from(indexes) };
};

// ページの前のページから続く区切り(ラベル行)。ページがラベル行で始まらないとき、そのページの先頭の行より前の一番近いラベル行
//   (全部の行の番号)。無ければ -1。
export const resolveCarriedLabelIndex = (
  fullLabelViewIndexes: ArrayLike<number>,
  window: Pick<PageWindow, 'firstRow'>,
): number => {
  let carried = -1;
  for (let k = 0; k < fullLabelViewIndexes.length; k += 1) {
    const index = fullLabelViewIndexes[k] ?? -1;
    if (index >= window.firstRow) {
      return index === window.firstRow ? -1 : carried;
    }
    carried = index;
  }
  return carried;
};

// ページの中の縦固定のラベル行(labelRow.sticky)。ページの中のラベル行で決まらない(ページの先頭から最初のラベル行の前まで)
//   ときは、前のページから続く区切りの名前を出します(引き継ぎ仕様の「ページの途中から始まる区切りでも、その区切りの名前を上に
//   出す」)。スクロールが先頭(0)のときは出さない(ページの最初の行を隠さない)。続く区切りの labelViewIndex は負(ページの中の
//   番号 = 通し番号 - ページの先頭の行)。resolve は機能 labelRow の resolveStickyLabel。
export const resolvePagedStickyLabel = (
  resolve: (indexes: ArrayLike<number>, metrics: StickyLabelMetrics, top: number) => StickyLabelResolution | null,
  pageLabelViewIndexes: ArrayLike<number>,
  carried: { viewIndex: number; height: number } | null,
  rowMetrics: StickyLabelMetrics,
  logicalScrollTop: number,
): StickyLabelResolution | null => {
  const inPage = pageLabelViewIndexes.length > 0 ? resolve(pageLabelViewIndexes, rowMetrics, logicalScrollTop) : null;
  if (inPage !== null || carried === null || logicalScrollTop <= 0 || rowMetrics.rowCount <= 0) {
    return inPage;
  }
  const first = pageLabelViewIndexes.length > 0 ? (pageLabelViewIndexes[0] ?? -1) : -1;
  if (first >= 0 && rowMetrics.rowAtContentY(logicalScrollTop) >= first) {
    return null;
  }
  let pushOffset = 0;
  if (first >= 0) {
    const nextTop = rowMetrics.rowTop(first) - logicalScrollTop;
    if (nextTop < carried.height) {
      pushOffset = Math.min(carried.height, Math.max(carried.height - nextTop, 0));
    }
  }
  return { labelViewIndex: carried.viewIndex, height: carried.height, pushOffset };
};