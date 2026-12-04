// 追加(1.13.0 / 差分の表示 trackChanges の baseline): 今の行と baseline を突き合わせるランナーです(React 非依存。React 版・
//   Solid 版で共用。機能の部品 diffView が作り、changeTracker が baseline のときに使う)。
//   - baseline のキーの索引は baseline(の配列の参照)が変わったときに 1 回だけ作ります(rowKeyGetter を描くたびに作り直す
//     利用側でも作り直さない)。
//   - 行ごとの結果は行のオブジェクトで控え(logic/rowDiff の RowDiffCache)、1 つのセルを直したときは直した行だけを比べ直します。
//   - 大きな表(初めての比較・baseline や rows の丸ごとの差し替え)は時間分割にします。update() の中で 1 つ目の区切り
//     (SYNC_BUDGET_MS)まで比べ、終わらなければ残りを後で続けます。続けている間は前に出し終えた結果を見せ、終わったら
//     購読者へ知らせます。途中で rows が変わったら最初からやり直します(比べ終えた行は控えから引くので速い)。
//   - getChanges() などの読み出しは flush() で残りを同期で終えてから読みます。
import type { GridColumn, GridRowKey } from '../model/gridTypes.unbound';
import type { UnsavedRecords } from '../logic/changeTracking';
import {
  accumulateRowDiff,
  buildBaselineIndex,
  computeRowDiff,
  diffRowCellsCached,
  resolveRemovedRows,
  type BaselineIndex,
  type RowDiffCache,
  type RowDiffResult,
} from '../logic/rowDiff';
import { nowMs } from '../logic/chunkedLoop';

// 型だけの宣言です(ブラウザに process は無く、利用側のバンドラが process.env.NODE_ENV を文字列へ置き換える)。
declare const process: { env: { NODE_ENV?: string } };

// update() の中で同期で比べる時間(これで終わる表は描く前に印がそろう)と、続きの 1 回の時間。
const SYNC_BUDGET_MS = 8;
const SLICE_BUDGET_MS = 10;

export type RowDifferArgs<T> = {
  rows: readonly T[];
  baseline: readonly T[];
  rowKeyGetter: (row: T, index: number) => GridRowKey;
  // 比べる列(計算列を除いた列。changeTracker の getTrackedColumns と同じ)。
  trackedColumns: ReadonlyMap<string, GridColumn<T>>;
};

export type RowDiffer<T> = {
  // 入力を渡します。比べ終えた結果が変わったら true(同期で終えたとき)。続きが要るときは後で購読者へ知らせます。
  update: (args: RowDifferArgs<T>) => boolean;
  // 最後に出し終えた結果(まだ一度も無ければ null)。
  current: () => RowDiffResult<T> | null;
  // 続けている比較を同期で終えます。
  flush: () => void;
  // 追加(1.13.0 の実アプリでの点検 RD3-01): まだ渡していない rows(onRowsChange で出した新しい行)と比べた結果を、ランナーの
  //   状態を変えずに同期で求めます(onRowsChange の中の getChanges() がその変更を含むように)。比べたことが無ければ null。
  peek: (rows: readonly T[]) => RowDiffResult<T> | null;
  // baseline のキーの索引(まだ無ければ null)。削除の行の場所を決めるのに使います。
  getBaselineIndex: () => BaselineIndex<T> | null;
  isRunning: () => boolean;
  subscribe: (listener: () => void) => () => void;
  dispose: () => void;
};

type Job<T> = {
  args: RowDifferArgs<T>;
  baselineIndex: BaselineIndex<T>;
  columns: ReadonlyMap<string, GridColumn<T>>;
  next: number;
  target: { records: UnsavedRecords; added: Map<GridRowKey, { index: number }>; seen: Set<GridRowKey>; cellCount: number };
};

// 比べる列が同じか(キーの並びと値の読み書きの関数。列の配列を描くたびに作り直す利用側でも比べ直さない)。
const isSameColumns = <T,>(a: ReadonlyMap<string, GridColumn<T>>, b: ReadonlyMap<string, GridColumn<T>>): boolean => {
  if (a === b) {
    return true;
  }
  if (a.size !== b.size) {
    return false;
  }
  const other = b.entries();
  for (const [key, column] of a) {
    const next = other.next();
    if (next.done) {
      return false;
    }
    const [otherKey, otherColumn] = next.value;
    if (
      key !== otherKey ||
      column.getValue !== otherColumn.getValue ||
      column.setValue !== otherColumn.setValue ||
      column.editor !== otherColumn.editor
    ) {
      return false;
    }
  }
  return true;
};

// 前の結果から、位置の同じ数行だけが変わった rows の結果を作ります(できなければ null = 表全体を比べ直す)。
const PATCH_ROW_LIMIT = 1000;
const patchResult = <T,>(
  previous: RowDiffResult<T>,
  args: RowDifferArgs<T>,
  baselineIndex: BaselineIndex<T>,
  columns: ReadonlyMap<string, GridColumn<T>>,
  cache: RowDiffCache<T>,
): RowDiffResult<T> | null => {
  const { rows, rowKeyGetter } = args;
  const before = previous.rows;
  if (previous.baseline !== baselineIndex.baseline || rows.length !== before.length) {
    return null;
  }
  const changedAt: number[] = [];
  for (let index = 0; index < rows.length; index += 1) {
    if (rows[index] !== before[index]) {
      changedAt.push(index);
      if (changedAt.length > PATCH_ROW_LIMIT) {
        return null;
      }
    }
  }
  if (changedAt.length === 0) {
    return { ...previous, rows };
  }
  let records: UnsavedRecords | null = null;
  let cellCount = previous.cellCount;
  for (const index of changedAt) {
    const row = rows[index] as T;
    const key = rowKeyGetter(row, index);
    if (key !== rowKeyGetter(before[index] as T, index)) {
      return null;
    }
    if (previous.rowChanges.added.has(key)) {
      continue;
    }
    const at = baselineIndex.positions.get(key);
    if (at === undefined) {
      return null;
    }
    const saved = diffRowCellsCached(cache, row, baselineIndex.baseline[at] as T, columns);
    records ??= new Map(previous.records);
    const old = records.get(key);
    cellCount -= old?.saved.size ?? 0;
    if (saved === null) {
      records.delete(key);
    } else {
      records.set(key, { saved, index, present: true });
      cellCount += saved.size;
    }
  }
  return { ...previous, rows, records: records ?? previous.records, cellCount };
};

// 追加(1.13.0 のレビュー DB-8): baseline と rows で行のキーの型が違い(数値と文字列)、1 行も突き合わなかったとき(開発時だけ・
//   ランナーごとに 1 回)。すべての行が追加と削除になって見え、何が悪いか分からなかった。
const warnKeyTypeMismatch = (baselineType: string, rowsType: string): void => {
  console.warn(
    `[spreadsheet-grid] trackChanges.baseline: baseline の行のキー(${baselineType})と rows の行のキー(${rowsType})の型が違うため、` +
      'すべての行が追加と削除になりました(数値の 1 と文字列の \'1\' は別のキーです)。rowKeyGetter が baseline と rows で同じ型の' +
      'キーを返すようにしてください。\n' +
      `[spreadsheet-grid] trackChanges.baseline: every row is shown as added and removed because the baseline row keys (${baselineType}) ` +
      `and the rows' keys (${rowsType}) have different types (the number 1 and the string '1' are different keys). ` +
      'Make rowKeyGetter return keys of the same type for the baseline and the rows.',
  );
};

export const createRowDiffer = <T,>(): RowDiffer<T> => {
  let baselineIndex: BaselineIndex<T> | null = null;
  let columns: ReadonlyMap<string, GridColumn<T>> | null = null;
  let cache: RowDiffCache<T> = new WeakMap();
  let result: RowDiffResult<T> | null = null;
  // 最後に比べ始めた入力(同じ入力なら比べ直さない)。
  let lastRows: readonly T[] | null = null;
  let lastArgs: RowDifferArgs<T> | null = null;
  let job: Job<T> | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const listeners = new Set<() => void>();
  let warnedKeyType = false;

  const clearTimer = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const finish = (current: Job<T>) => {
    const { removed, removedKeys } = resolveRemovedRows(current.baselineIndex, current.target.seen);
    result = {
      rows: current.args.rows,
      baseline: current.baselineIndex.baseline,
      baselineIndex: current.baselineIndex,
      records: current.target.records,
      rowChanges: { added: current.target.added, removed },
      removedKeys,
      cellCount: current.target.cellCount,
    };
    job = null;
    if (process.env.NODE_ENV !== 'production' && !warnedKeyType) {
      const { seen, added } = current.target;
      const firstBaselineKey = current.baselineIndex.keys[0];
      const firstRowKey = seen.values().next().value;
      if (
        seen.size > 0 &&
        added.size === seen.size &&
        removedKeys.length > 0 &&
        firstBaselineKey !== undefined &&
        firstRowKey !== undefined &&
        typeof firstBaselineKey !== typeof firstRowKey
      ) {
        warnedKeyType = true;
        warnKeyTypeMismatch(typeof firstBaselineKey, typeof firstRowKey);
      }
    }
  };

  // budget ms まで比べます。終えたら true。
  const run = (budgetMs: number): boolean => {
    const current = job;
    if (current === null) {
      return true;
    }
    const { rows, rowKeyGetter } = current.args;
    const start = nowMs();
    const total = rows.length;
    while (current.next < total) {
      // 256 行ごとに時計を見ます(行ごとに見ると時計の読み出しが重い)。
      const stop = Math.min(total, current.next + 256);
      for (let index = current.next; index < stop; index += 1) {
        accumulateRowDiff(current.target, rows[index] as T, index, current.baselineIndex, rowKeyGetter, current.columns, cache);
      }
      current.next = stop;
      if (budgetMs !== Infinity && nowMs() - start >= budgetMs && current.next < total) {
        return false;
      }
    }
    finish(current);
    return true;
  };

  const notify = () => {
    for (const listener of [...listeners]) {
      listener();
    }
  };

  const schedule = () => {
    clearTimer();
    timer = setTimeout(() => {
      timer = null;
      if (job === null) {
        return;
      }
      if (run(SLICE_BUDGET_MS)) {
        notify();
      } else {
        schedule();
      }
    }, 0);
  };

  const update = (args: RowDifferArgs<T>): boolean => {
    let baselineChanged = false;
    if (baselineIndex === null || baselineIndex.baseline !== args.baseline) {
      baselineIndex = buildBaselineIndex(args.baseline, args.rowKeyGetter);
      baselineChanged = true;
    }
    let columnsChanged = false;
    if (columns === null || !isSameColumns(columns, args.trackedColumns)) {
      columns = args.trackedColumns;
      columnsChanged = true;
      // 比べ方が変わったら行ごとの控えは使えない。
      cache = new WeakMap();
    }
    if (!baselineChanged && !columnsChanged && args.rows === lastRows) {
      // 変更(1.13.0 のレビュー DB-6): 付け直し(StrictMode)で残りの比較を続けます(外したときは時計を止めるだけ)。
      if (job !== null && timer === null) {
        schedule();
      }
      return false;
    }
    lastRows = args.rows;
    lastArgs = args;
    // 1 つのセルを直したとき(同じ長さで、行のキーの変わらない数行だけが別のオブジェクト)は、前の結果のその行だけを比べ直します
    //   (表全体を通さない。20 万行の表で直すたびに 1 フレームを超えていた)。
    if (!baselineChanged && !columnsChanged && job === null && result !== null) {
      const patched = patchResult(result, args, baselineIndex, columns, cache);
      if (patched !== null) {
        clearTimer();
        result = patched;
        return true;
      }
    }
    clearTimer();
    job = {
      args,
      baselineIndex,
      columns,
      next: 0,
      target: { records: new Map(), added: new Map(), seen: new Set(), cellCount: 0 },
    };
    if (run(SYNC_BUDGET_MS)) {
      return true;
    }
    schedule();
    return false;
  };

  const flush = () => {
    if (job !== null) {
      clearTimer();
      run(Infinity);
      notify();
    }
  };

  return {
    update,
    current: () => result,
    flush,
    peek: (rows) => {
      if (baselineIndex === null || columns === null || lastArgs === null) {
        return null;
      }
      flush();
      if (rows === lastRows) {
        return result;
      }
      const args = { ...lastArgs, rows };
      const patched = result === null ? null : patchResult(result, args, baselineIndex, columns, cache);
      return patched ?? computeRowDiff(rows, baselineIndex, args.rowKeyGetter, columns, cache);
    },
    isRunning: () => job !== null,
    getBaselineIndex: () => baselineIndex,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    // 変更(1.13.0 のレビュー DB-6): 外したときは時計を止めるだけにします(前は残りを同期で比べ終えていて、大きな表を比べている
    //   途中で外すと外す処理が長く止まっていた)。付け直したら次の update が続きを始め、読み出しは flush が終えます。
    dispose: clearTimer,
  };
};