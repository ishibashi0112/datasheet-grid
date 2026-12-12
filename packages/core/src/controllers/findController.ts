// 追加(F-2 / セル内検索): 検索バーの状態(開閉 / クエリ / ヒット / カレント)と走査を持つコントローラです(React 非依存)。
//   - 走査は logic/chunkedLoop の時間分割(1 チャンク 10ms)で行い、入力・描画を止めません。再走査の要因は
//     クエリ / 大文字小文字 / rowModel(行の差し替え・ソート・フィルター)/ 列の変化。走査中に要因が変わったら
//     世代(generation)で古い結果を捨てます。
//   - 結果はスナップショット(ValueStore)で公開し、React は useSyncExternalStore で購読、描画側は index(rowIndex →
//     colIndex → 範囲)で O(1) にセルのヒットを引きます。
//   - 順送り(next / prev)とクエリ確定時はカレントのヒットへ onNavigate(rowIndex, colIndex)(シェルが selectCell +
//     スクロール)。ヒット数は MAX_MATCHES で打ち切り(truncated = true)。
//   - SSRM の未ロード行(getRow が undefined)は読み飛ばします(ロード済み範囲だけが対象)。
import type { GridColumn, RowModel } from '../model/gridTypes.unbound';

// 追加(1.9.0 の実アプリの点検 T3-02 / T6-09): カレントへ移る理由(ツリーデータで、打っている途中に開いた親を次の文字で閉じ直すため)。
export type FindNavigateCause = 'query' | 'step';
import { runChunked } from '../logic/chunkedLoop';
import {
  buildFindIndex,
  findRangesInCell,
  resolveCurrentAfterRescan,
  resolveFindCellText,
  isFindableColumn,
  stepFindIndex,
  type FindIndex,
  type FindMatch,
} from '../logic/find';
import { createValueStore } from '../logic/valueStore';
import { isSyntheticColumnKey } from '../logic/detailRow';

export type FindChangeParams = {
  query: string;
  matchCount: number;
  // 0 始まりのカレント(ヒットなしは null)。
  currentIndex: number | null;
  open: boolean;
  // 追加(1.2.0 / G-15): ヒットを MAX_FIND_MATCHES で打ち切ったか。
  truncated: boolean;
};

export type FindArgs<T> = {
  enabled: boolean;
  rowModel: RowModel<T>;
  // 走査する列(視覚順の論理列。合成列は読み飛ばす。colIndex はこの配列の index)。
  columns: readonly GridColumn<T>[];
  caseSensitive: boolean;
  // 変更(1.9.0 の実アプリの点検 T3-02 / T6-09): cause = 'query'(打った文字で探し直した結果へ)/ 'step'(次へ / 前へ)。
  onNavigate: (rowIndex: number, colIndex: number, cause: FindNavigateCause) => void;
  onChange?: (params: FindChangeParams) => void;
  // 追加(1.0.2 / レビュー QB-1): 条件付き書式(状態チップ / データバー)を描くか(既定 true)。描かない構成(`/lite` で
  //   条件付き書式の機能が無い)では、画面に出ていないチップの label ではなく値の文字を探し、データバーの
  //   showValue: false の列も(値の文字が出るので)探します。
  conditionalFormat?: boolean | undefined;
  // 追加(1.9.0 / ツリーデータ): rowModel が描いている表と別(全部開いた木 = 閉じた中の行も探す)のとき、ヒットの行を描いている
  //   表のビューの行へ写す関数(閉じた中の行は -1)。ヒットの rowIndex と onNavigate の rowIndex は rowModel の番号のまま。
  //   写しが変わったら(開閉)印の索引だけを作り直し、探し直しません。
  toViewRow?: ((rowIndex: number) => number) | undefined;
  // 追加(1.11.0 / 複数選択): 複数選択のセルの文字の区切り(文言の `multiSelectSeparator`。既定「、」)。画面のチップの印と
  //   同じ位置にするため、シェルは同じ値を渡します。
  multiSelectSeparator?: string | undefined;
  // 追加(1.12.0 / 検索と置換の「選んだ範囲だけ」): 探す範囲(表のビューの行 × colIndex。両端を含む)。null / 省略 = 表全体。
  //   行は toViewRow で写した表のビューの行で比べます(ツリーデータで閉じた中の行は範囲の外)。
  scope?: FindScope | null | undefined;
  // 追加(1.16.0 / セルの結合): 結合に隠れたセル(縦の結合の 2 行目以降・横の結合の右の列)か。隠れたセルは数えません(結合した
  //   セルは 1 つの当たり)。行は rowModel の番号。結合の無い構成は未指定。
  isHiddenCell?: ((rowIndex: number, colIndex: number) => boolean) | undefined;
};

// startRow / endRow は範囲の行の外枠。rows があれば範囲の行はその集まり(入れたときの行が、置換で絞り込みから外れたり
//   並びが動いたりして、続いていないとき。core controllers/findReplaceController が行のキーから決め直す)。
export type FindScope = {
  startRow: number;
  endRow: number;
  startCol: number;
  endCol: number;
  rows?: ReadonlySet<number> | undefined;
  // 追加(1.19.0 / 複数の範囲): 範囲を足した表で「選んだ範囲だけ」を入れたときの範囲ごと(上の行・列はそれらを囲む長方形)。
  //   あるときは範囲の中かをこれで決めます(どれかの範囲の中)。
  parts?: readonly FindScope[] | undefined;
};

// 追加(1.12.0): 範囲の中か(行は表のビューの行)。
export const isInFindScope = (scope: FindScope, viewRow: number, colIndex: number): boolean =>
  scope.parts !== undefined
    ? scope.parts.some((part) => isInFindScope(part, viewRow, colIndex))
    : viewRow >= scope.startRow &&
      viewRow <= scope.endRow &&
      colIndex >= scope.startCol &&
      colIndex <= scope.endCol &&
      (scope.rows === undefined || scope.rows.has(viewRow));

// 追加(1.19.0 / 複数の範囲): 範囲の色を塗る範囲ごと(範囲が 1 つならそれだけ)。
export const findScopeParts = (scope: FindScope): readonly FindScope[] => scope.parts ?? [scope];

// 追加(1.12.0): 範囲の行の続いている塊(範囲の色を塊ごとに塗る)。
export const findScopeRowRuns = (scope: FindScope): Array<{ startRow: number; endRow: number }> => {
  if (scope.rows === undefined) {
    return [{ startRow: scope.startRow, endRow: scope.endRow }];
  }
  const sorted = [...scope.rows].sort((a, b) => a - b);
  const runs: Array<{ startRow: number; endRow: number }> = [];
  for (const row of sorted) {
    const last = runs[runs.length - 1];
    if (last && row === last.endRow + 1) {
      last.endRow = row;
    } else {
      runs.push({ startRow: row, endRow: row });
    }
  }
  return runs;
};

export type FindSnapshot = {
  open: boolean;
  query: string;
  matches: readonly FindMatch[];
  index: FindIndex;
  currentIndex: number | null;
  scanning: boolean;
  truncated: boolean;
  // 追加(1.12.0 の実アプリの点検 RC4-02): 開く操作(Ctrl+F / Ctrl+H / openFind)のたびに増える番号。検索バーはこれが変わったら
  //   入力欄へフォーカスを移します(開いたままグリッドへ戻った後にもう一度開くと、検索の欄へ戻れる)。
  focusRequest: number;
};

export type FindController<T> = {
  update: (args: FindArgs<T>) => void;
  open: (query?: string) => void;
  close: () => void;
  setQuery: (query: string) => void;
  next: () => void;
  prev: () => void;
  // 追加(1.12.0 / 検索と置換): (rowIndex, colIndex) のセルより後ろの最初のヒットへ移ります(無ければ最初のヒット)。
  //   afterRescan = true は、置換で行が変わった後の探し直しが終わってから移ります(探し直しまで待つ)。移る先は今の結果で
  //   そのセルの次のヒットを行のキーと列で覚えておき、探し直した結果の同じセルへ(置換した行が絞り込みから外れたり並びが
  //   動いたりしても、次のヒットを飛ばさない)。そのセルが当たらなくなっていたら、その位置から後ろの最初のヒットへ。
  continueAfter: (rowIndex: number, colIndex: number, afterRescan: boolean) => void;
  // 追加(1.12.0 の実アプリの点検 RC6-03): 次の探し直しが終わったら、今のヒットへ移ります(「選んだ範囲だけ」を入れた / 外した
  //   ときに、アクティブセルを範囲の中の当たりへ。↑↓ と同じ)。
  navigateAfterRescan: () => void;
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => FindSnapshot;
  dispose: () => void;
};

// 追加(1.12.0): (rowIndex, colIndex) のセルより後ろの最初のヒット(無ければ 0。ヒットが無ければ null)。
export const firstFindMatchAfter = (matches: readonly FindMatch[], rowIndex: number, colIndex: number): number | null => {
  if (matches.length === 0) {
    return null;
  }
  const found = matches.findIndex(
    (match) => match.rowIndex > rowIndex || (match.rowIndex === rowIndex && match.colIndex > colIndex),
  );
  return found < 0 ? 0 : found;
};

// 追加(1.12.0): 置換の後の探し直しで移る先。覚えておいたヒット(行のキーと列)が新しい結果にあればそこ、無ければその位置から
//   後ろ(その位置を含む)の最初のヒット。キーが無い(次のヒットが無かった)ときは位置の後ろ。
const resolveResumeIndex = <T,>(
  matches: readonly FindMatch[],
  rowModel: RowModel<T>,
  resume: { rowIndex: number; colIndex: number; rowKey: unknown; columnKey: string },
): number | null => {
  if (matches.length === 0) {
    return null;
  }
  if (resume.rowKey === undefined) {
    return firstFindMatchAfter(matches, resume.rowIndex, resume.colIndex);
  }
  const same = matches.findIndex((match) => match.columnKey === resume.columnKey && rowModel.getRowKey(match.rowIndex) === resume.rowKey);
  if (same >= 0) {
    return same;
  }
  const found = matches.findIndex(
    (match) => match.rowIndex > resume.rowIndex || (match.rowIndex === resume.rowIndex && match.colIndex >= resume.colIndex),
  );
  return found < 0 ? 0 : found;
};

export const MAX_FIND_MATCHES = 10000;
// 行ごとのヒットを控える表の大きさ(グローバルフィルターの時間分割と同じ 5 万行)。
export const FIND_HIT_CACHE_ROW_THRESHOLD = 50_000;

const EMPTY_INDEX: FindIndex = new Map();

// 行ごとのヒット(行の中の列と位置)。
type RowFindHit = { colIndex: number; columnKey: string; start: number; length: number };
const NO_ROW_HITS: readonly RowFindHit[] = [];

const isSameMatches = (a: readonly FindMatch[], b: readonly FindMatch[]): boolean =>
  a.length === b.length &&
  a.every((match, index) => {
    const other = b[index];
    return (
      match.rowIndex === other.rowIndex &&
      match.colIndex === other.colIndex &&
      match.columnKey === other.columnKey &&
      match.start === other.start &&
      match.length === other.length
    );
  });

export const createFindController = <T,>(): FindController<T> => {
  let args: FindArgs<T> | null = null;
  let generation = 0;
  // 追加(1.0.1 / 2026-11-09 実アプリの総点検 AP-19): 行(オブジェクト)ごとのヒットの控えです(クエリ・大文字小文字・列が
  //   同じ間だけ)。rows がよく変わる表(毎秒行を足すログなど)では、行が変わるたびに最初から走査し直して 100 万行では
  //   終わらず、「検索中…」のままだった。同じ行のオブジェクトは読み直さないので、やり直しは足した / 変えた行だけで済みます。
  let hitCache: {
    columns: readonly GridColumn<T>[];
    query: string;
    caseSensitive: boolean;
    conditionalFormatShown: boolean;
    separator: string | undefined;
    byRow: WeakMap<object, readonly RowFindHit[]>;
  } | null = null;
  // 追加(1.0.1 / AP-19): 打った直後の走査(最初のヒットへ移る)が、行の変化によるやり直しで取り消されても移動を忘れない。
  let pendingNavigate = false;
  // 追加(1.12.0 の実アプリの点検 RC6-03): 次の探し直しが終わったら、今のヒットへ ↑↓ と同じ移動('step')をします。
  let pendingStepNavigate = false;
  // 追加(1.12.0 / 検索と置換): 置換の後の探し直しで移る先(このセルより後ろの最初のヒット)。
  let resumeAfter: { rowIndex: number; colIndex: number; rowKey: unknown; columnKey: string } | null = null;
  // 追加(1.9.0): 印の索引を作ったときの写し(ツリーデータの開閉で変わったら索引だけ作り直す)。
  let indexedToViewRow: ((rowIndex: number) => number) | undefined;
  let scanned: {
    rowModel: RowModel<T>;
    columns: readonly GridColumn<T>[];
    query: string;
    caseSensitive: boolean;
    conditionalFormatShown: boolean;
    separator: string | undefined;
    scope: FindScope | null;
    // 追加(1.16.0 の別視点のレビュー): 結合に隠れたセルの判定(結合の表が変われば探し直す)。
    isHiddenCell: ((rowIndex: number, colIndex: number) => boolean) | undefined;
  } | null = null;
  const store = createValueStore<FindSnapshot>({
    open: false,
    query: '',
    matches: [],
    index: EMPTY_INDEX,
    currentIndex: null,
    scanning: false,
    truncated: false,
    focusRequest: 0,
  });

  const patch = (next: Partial<FindSnapshot>) => {
    store.setSnapshot({ ...store.getSnapshot(), ...next });
  };

  // 変更(onFindChange の連続呼び出し): 前回と同じ内容は通知しません(API の約束どおり「変わったとき」だけ)。
  //   利用側がインラインの rowKeyGetter を渡すと再レンダーごとに rowModel が作り直されて再走査になり、結果が同じでも
  //   通知していたため、onFindChange の中で setState すると「通知 → 再レンダー → 再走査 → 通知」が止まらなかった。
  let lastNotified: FindChangeParams | null = null;
  const notify = () => {
    const s = store.getSnapshot();
    const params: FindChangeParams = {
      query: s.query,
      matchCount: s.matches.length,
      currentIndex: s.currentIndex,
      open: s.open,
      truncated: s.truncated,
    };
    if (
      lastNotified !== null &&
      lastNotified.query === params.query &&
      lastNotified.matchCount === params.matchCount &&
      lastNotified.currentIndex === params.currentIndex &&
      lastNotified.open === params.open &&
      lastNotified.truncated === params.truncated
    ) {
      return;
    }
    lastNotified = params;
    args?.onChange?.(params);
  };

  const navigateToCurrent = (cause: FindNavigateCause) => {
    const s = store.getSnapshot();
    if (s.currentIndex === null) {
      return;
    }
    const match = s.matches[s.currentIndex];
    if (match) {
      args?.onNavigate(match.rowIndex, match.colIndex, cause);
    }
  };

  const clearResults = () => {
    generation += 1;
    scanned = null;
    hitCache = null;
    pendingNavigate = false;
    pendingStepNavigate = false;
    resumeAfter = null;
    patch({ matches: [], index: EMPTY_INDEX, currentIndex: null, scanning: false, truncated: false });
  };

  // 走査(時間分割)。完了時にカレントを決めて onNavigate。
  // 変更(1.0.1 のレビュー RB-3): 控えから返した行があった走査の後は、控えを使わずに 1 回走査し直して確かめます(fresh)。
  //   行のオブジェクトをその場で書き換えて新しい配列を渡す使い方では、同じオブジェクトの控えが古く、古い件数と印を出し続けて
  //   いた。確かめた走査の控えを次の控えにします。
  const rescan = (navigate: boolean, fresh = false) => {
    const current = args;
    const s = store.getSnapshot();
    if (!current || !s.open || s.query.length === 0) {
      clearResults();
      notify();
      return;
    }
    generation += 1;
    const myGeneration = generation;
    const { rowModel, columns, caseSensitive } = current;
    const conditionalFormatShown = current.conditionalFormat !== false;
    const separator = current.multiSelectSeparator;
    const scope = current.scope ?? null;
    const toViewRow = current.toViewRow;
    const query = s.query;
    // 変更(1.0.1 / AP-19): 同じクエリのやり直し(行・列の変化)では、走査の間も前の結果と件数を出したままにします
    //   (「検索中…」へ戻さない)。
    const sameQueryAsShown = scanned !== null && scanned.query === query && scanned.caseSensitive === caseSensitive;
    scanned = { rowModel, columns, query, caseSensitive, conditionalFormatShown, separator, scope, isHiddenCell: current.isHiddenCell };
    if (
      fresh ||
      hitCache === null ||
      hitCache.columns !== columns ||
      hitCache.query !== query ||
      hitCache.caseSensitive !== caseSensitive ||
      hitCache.conditionalFormatShown !== conditionalFormatShown ||
      hitCache.separator !== separator
    ) {
      hitCache = { columns, query, caseSensitive, conditionalFormatShown, separator, byRow: new WeakMap() };
    }
    const byRow = hitCache.byRow;
    let cacheHits = 0;
    const shouldNavigate = navigate || pendingNavigate;
    pendingNavigate = shouldNavigate;
    const previousCurrent = s.currentIndex === null ? null : (s.matches[s.currentIndex] ?? null);
    const matches: FindMatch[] = [];
    let truncated = false;
    const total = rowModel.getRowCount();
    // 控えは大きな表だけで使います(小さな表は毎回読み直す。列の getValue / valueFormatter が行の外の値を読んでも古くならない)。
    const useCache = total > FIND_HIT_CACHE_ROW_THRESHOLD;
    // 変更(1.0.2 / G-16): チップの label を探すため、行の位置も渡します(チップの関数へ渡す)。
    const hitsOf = (row: T, rowIndex: number): readonly RowFindHit[] => {
      const hits: RowFindHit[] = [];
      columns.forEach((column, colIndex) => {
        if (isSyntheticColumnKey(column.key) || !isFindableColumn(column, conditionalFormatShown, row)) {
          return;
        }
        const text = resolveFindCellText(
          column,
          row,
          !conditionalFormatShown || column.conditionalFormat?.chips === undefined
            ? undefined
            : {
                rowIndex,
                sourceRowIndex: rowModel.getSourceIndex(rowIndex) ?? rowIndex,
                rowKey: rowModel.getRowKey(rowIndex) ?? rowIndex,
                colIndex,
              },
          separator,
        );
        for (const range of findRangesInCell(column, row, text, query, caseSensitive, separator)) {
          hits.push({ colIndex, columnKey: String(column.key), start: range.start, length: range.length });
        }
      });
      return hits.length === 0 ? NO_ROW_HITS : hits;
    };
    if (!sameQueryAsShown && !s.scanning) {
      patch({ scanning: true });
    }
    void runChunked(
      total,
      (rowIndex) => {
        if (truncated) {
          return;
        }
        const row = rowModel.getRow(rowIndex);
        if (row === undefined) {
          return;
        }
        // 追加(1.9.0 / ツリーデータ): 子を持つ行の集計のある列(画面は集計値)は探しません。
        const treeAggregates = rowModel.getTreeRow?.(rowIndex)?.aggregates;
        let hits: readonly RowFindHit[] | undefined;
        if (useCache && typeof row === 'object' && row !== null) {
          hits = byRow.get(row);
          if (hits === undefined) {
            hits = hitsOf(row, rowIndex);
            byRow.set(row, hits);
          } else {
            cacheHits += 1;
          }
        } else {
          hits = hitsOf(row, rowIndex);
        }
        // 追加(1.12.0): 「選んだ範囲だけ」の範囲の外の行は数えません(控えは範囲に関係なく行ごと)。
        const viewRow = scope === null ? rowIndex : toViewRow ? toViewRow(rowIndex) : rowIndex;
        const isHiddenCell = current.isHiddenCell;
        for (const hit of hits) {
          if (treeAggregates !== undefined && hit.columnKey in treeAggregates) {
            continue;
          }
          if (isHiddenCell !== undefined && isHiddenCell(rowIndex, hit.colIndex)) {
            continue;
          }
          if (scope !== null && !isInFindScope(scope, viewRow, hit.colIndex)) {
            continue;
          }
          if (matches.length >= MAX_FIND_MATCHES) {
            truncated = true;
            return;
          }
          matches.push({ rowIndex, colIndex: hit.colIndex, columnKey: hit.columnKey, start: hit.start, length: hit.length });
        }
      },
      { isCancelled: () => generation !== myGeneration },
    ).then((completed) => {
      if (!completed || generation !== myGeneration) {
        return;
      }
      pendingNavigate = false;
      const stepAfterRescan = pendingStepNavigate;
      pendingStepNavigate = false;
      // 確かめた結果が控えの結果と同じなら、そのままにします(印を描き直さない)。
      if (fresh && truncated === store.getSnapshot().truncated && isSameMatches(store.getSnapshot().matches, matches)) {
        return;
      }
      const resume = resumeAfter;
      resumeAfter = null;
      const currentIndex =
        resume !== null
          ? resolveResumeIndex(matches, rowModel, resume)
          : resolveCurrentAfterRescan(matches, previousCurrent);
      patch({ matches, index: buildFindIndex(matches, args?.toViewRow), currentIndex, scanning: false, truncated });
      indexedToViewRow = args?.toViewRow;
      notify();
      if (shouldNavigate) {
        navigateToCurrent('query');
      } else if (resume !== null || stepAfterRescan) {
        navigateToCurrent('step');
      }
      if (!fresh && cacheHits > 0) {
        rescan(false, true);
      }
    });
  };

  const needsRescan = (): boolean => {
    const s = store.getSnapshot();
    if (!args || !s.open || s.query.length === 0) {
      return false;
    }
    return (
      scanned === null ||
      scanned.rowModel !== args.rowModel ||
      scanned.columns !== args.columns ||
      scanned.query !== s.query ||
      scanned.caseSensitive !== args.caseSensitive ||
      scanned.conditionalFormatShown !== (args.conditionalFormat !== false) ||
      scanned.separator !== args.multiSelectSeparator ||
      scanned.scope !== (args.scope ?? null) ||
      scanned.isHiddenCell !== args.isHiddenCell
    );
  };

  return {
    update: (next) => {
      const previous = args;
      args = next;
      if (!next.enabled) {
        if (store.getSnapshot().open) {
          patch({ open: false, query: '' });
          clearResults();
          notify();
        }
        return;
      }
      // rowModel / 列 / 大文字小文字の変化で再走査(開いていてクエリがあるときだけ)。カレントの移動はしない。
      if (previous !== next && needsRescan()) {
        rescan(false);
        return;
      }
      // 追加(1.9.0 / ツリーデータ): 写し(開閉)だけが変わったら、印の索引を作り直します。
      const s = store.getSnapshot();
      if (next.toViewRow !== indexedToViewRow && !s.scanning) {
        indexedToViewRow = next.toViewRow;
        if (s.matches.length > 0) {
          patch({ index: buildFindIndex(s.matches, next.toViewRow) });
        }
      }
    },
    open: (query) => {
      if (!args?.enabled) {
        return;
      }
      const s = store.getSnapshot();
      const nextQuery = query ?? s.query;
      patch({ open: true, query: nextQuery, focusRequest: s.focusRequest + 1 });
      if (nextQuery !== s.query || !s.open) {
        rescan(true);
      } else {
        notify();
      }
    },
    close: () => {
      const s = store.getSnapshot();
      if (!s.open) {
        return;
      }
      patch({ open: false, query: '' });
      clearResults();
      notify();
    },
    setQuery: (query) => {
      const s = store.getSnapshot();
      if (!s.open || query === s.query) {
        return;
      }
      resumeAfter = null;
      patch({ query });
      rescan(true);
    },
    next: () => {
      const s = store.getSnapshot();
      const currentIndex = stepFindIndex(s.currentIndex, s.matches.length, 1);
      patch({ currentIndex });
      notify();
      navigateToCurrent('step');
    },
    prev: () => {
      const s = store.getSnapshot();
      const currentIndex = stepFindIndex(s.currentIndex, s.matches.length, -1);
      patch({ currentIndex });
      notify();
      navigateToCurrent('step');
    },
    continueAfter: (rowIndex, colIndex, afterRescan) => {
      if (afterRescan) {
        // 今の結果でこのセルの次のヒット(探し直した後に行のキーと列で探す)。
        const s = store.getSnapshot();
        const nextIndex = firstFindMatchAfter(s.matches, rowIndex, colIndex);
        const next = nextIndex === null ? undefined : s.matches[nextIndex];
        resumeAfter =
          next === undefined || !args
            ? { rowIndex, colIndex, rowKey: undefined, columnKey: '' }
            : { rowIndex: next.rowIndex, colIndex: next.colIndex, rowKey: args.rowModel.getRowKey(next.rowIndex), columnKey: next.columnKey };
        return;
      }
      const s = store.getSnapshot();
      patch({ currentIndex: firstFindMatchAfter(s.matches, rowIndex, colIndex) });
      notify();
      navigateToCurrent('step');
    },
    navigateAfterRescan: () => {
      pendingStepNavigate = true;
    },
    subscribe: store.subscribe,
    getSnapshot: store.getSnapshot,
    dispose: () => {
      generation += 1;
      args = null;
    },
  };
};
