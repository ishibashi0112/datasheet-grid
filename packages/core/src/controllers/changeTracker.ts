// 追加(1.8.0 / 変更の追跡): trackChanges のコントローラです(React 非依存。React 版・Solid 版で共用)。
//   - グリッドの変更は historyController が onGridRowsChange で知らせ(変更の前後の rows)、ここで保存済みの値を控えます
//     (logic/changeTracking の recordGridRowsChange)。外からの rows の差し替えと applyRows の undoable: false は控えません。
//   - update(args) は描いたあとに毎回呼ばれ(レイアウト effect)、描いた rows に控えを合わせて(今の値が戻った列を外す)
//     件数が変わったら購読者へ知らせます。印は描画が控えと描いた行の値から決める(値が保存済みの値と違うセルだけ)ので、
//     控えを合わせる前に描かれても行の値と食い違いません。
//   - 利用側への通知(onChangesChange)は notifyChanges(シェルが passive の effect で毎回呼ぶ。件数が変わったときだけ呼ぶ)。
//   - 保存済みにする(markChangesSaved)と元に戻す(revertChanges)。元に戻すは applyRows(履歴 1 つ・onRowsChange 1 回)。
import type { GridChanges, GridChangedRow, GridChangesSummary, GridColumn, GridRowKey } from '../model/gridTypes.unbound';
import {
  buildOriginalRow,
  countUnsaved,
  createRowLocator,
  reconcileUnsavedRecords,
  recordGridRowsChange,
  resolveTrackedColumns,
  resolveUnsavedColumnKeys,
  type UnsavedCells,
  type UnsavedRecords,
} from '../logic/changeTracking';
import { getCellValue, setCellValue } from '../utils/permissions';

export type ChangeTrackerArgs<T> = {
  // trackChanges && clientSide && rowKeyGetter あり(シェルが決める)。
  enabled: boolean;
  rows: T[];
  // 列の定義(隠した列も含む。比べる列はこの中の計算列でないもの)。
  columns: readonly GridColumn<T>[];
  rowKeyGetter: ((row: T, index: number) => GridRowKey) | undefined;
  // 元に戻すの書き込み口(historyController の applyRows。履歴に積む)。onRowsChange が無ければ undefined。
  applyRows: ((next: (prev: T[]) => T[]) => void) | undefined;
};

export type ChangeTrackerSnapshot = {
  // 控えが変わるたびに増える(描画が控えを読み直す合図)。
  version: number;
  rowCount: number;
  cellCount: number;
};

// 保存済みにする対象: 行のキーの配列か、保存に送った getChanges() の結果(送った後に打ち直したセルは未保存のまま)。
export type MarkChangesSavedTarget<T> = readonly GridRowKey[] | GridChanges<T>;

// 元に戻す対象(行全体か、1 つのセル)。
export type RevertTarget = { rowKey: GridRowKey; columnKey?: string | undefined };

export type ChangeTracker<T> = {
  update: (args: ChangeTrackerArgs<T>) => void;
  // historyController の onGridRowsChange(グリッドが出した変更の前後の rows)。
  noteGridRowsChange: (prev: readonly T[], next: readonly T[]) => void;
  // 描画用: 今の rows にある行の控え(無ければ undefined)。変わると別の参照になる。
  getUnsavedCells: (rowKey: GridRowKey) => UnsavedCells | undefined;
  // 描画用: そのセルの保存済みの値(控えが無ければ undefined。値そのものが undefined のときは has で見分ける)。
  getSavedValue: (rowKey: GridRowKey, columnKey: string) => { value: unknown } | undefined;
  getChanges: () => GridChanges<T>;
  markChangesSaved: (target?: MarkChangesSavedTarget<T>) => void;
  revertChanges: (rowKeys?: readonly GridRowKey[]) => void;
  revert: (targets: readonly RevertTarget[]) => void;
  // 件数が前に知らせたときから変わっていれば callback を呼びます(onChangesChange。描いた後の passive の effect から)。
  notifyChanges: (callback: ((summary: GridChangesSummary) => void) | undefined) => void;
  // 比べる列(列のキー → 列。右クリックの項目が使う)。
  getTrackedColumns: () => ReadonlyMap<string, GridColumn<T>>;
  getSnapshot: () => ChangeTrackerSnapshot;
  subscribe: (listener: () => void) => () => void;
  dispose: () => void;
};

// 空の一覧(呼ぶたびに作る = 利用側が中身を書き換えても次に影響しない)。
const emptyChanges = <T,>(): GridChanges<T> => ({ rows: [], rowCount: 0, cellCount: 0 });

export const createChangeTracker = <T,>(): ChangeTracker<T> => {
  let args: ChangeTrackerArgs<T> | null = null;
  const records: UnsavedRecords = new Map();
  let trackedColumns: Map<string, GridColumn<T>> = new Map();
  let trackedColumnsSource: readonly GridColumn<T>[] | null = null;
  let lastRows: readonly T[] | null = null;
  // グリッドが出して、まだ描かれていない rows(描いた rows がこれなら、消えた行はグリッドの変更で消えた = 控えを残す)。
  //   rows の変わらない描き直し(グリッドだけが先に描かれる)では消しません。
  let pendingGridRows: readonly T[] | null = null;
  let snapshot: ChangeTrackerSnapshot = { version: 0, rowCount: 0, cellCount: 0 };
  let lastNotified: GridChangesSummary = { rowCount: 0, cellCount: 0 };
  const listeners = new Set<() => void>();

  const isEnabled = (): boolean => args !== null && args.enabled && args.rowKeyGetter !== undefined;

  const publish = (bump: boolean) => {
    const counts = countUnsaved(records);
    const changed = counts.rowCount !== snapshot.rowCount || counts.cellCount !== snapshot.cellCount;
    if (!bump && !changed) {
      return;
    }
    snapshot = { version: snapshot.version + 1, ...counts };
    for (const listener of [...listeners]) {
      listener();
    }
  };

  const notifyChanges = (callback: ((summary: GridChangesSummary) => void) | undefined) => {
    const { rowCount, cellCount } = snapshot;
    if (rowCount === lastNotified.rowCount && cellCount === lastNotified.cellCount) {
      return;
    }
    lastNotified = { rowCount, cellCount };
    callback?.({ rowCount, cellCount });
  };

  const clearAll = () => {
    if (records.size === 0) {
      return;
    }
    records.clear();
    publish(true);
  };

  const update = (next: ChangeTrackerArgs<T>) => {
    args = next;
    if (!isEnabled()) {
      lastRows = next.rows;
      pendingGridRows = null;
      clearAll();
      return;
    }
    const rowKeyGetter = next.rowKeyGetter as (row: T, index: number) => GridRowKey;
    const columnsChanged = next.columns !== trackedColumnsSource;
    if (columnsChanged) {
      trackedColumnsSource = next.columns;
      trackedColumns = resolveTrackedColumns(next.columns);
    }
    if (next.rows === lastRows && !columnsChanged) {
      return;
    }
    const fromGrid = next.rows === lastRows || next.rows === pendingGridRows;
    if (next.rows !== lastRows) {
      pendingGridRows = null;
    }
    lastRows = next.rows;
    const changed = reconcileUnsavedRecords(records, next.rows, rowKeyGetter, trackedColumns, fromGrid);
    // 列が変わったときも、控えがあれば描画に読み直させます(比べる列 = getTrackedColumns() の列のオブジェクトが替わるため)。
    publish(changed || (columnsChanged && records.size > 0));
  };

  const noteGridRowsChange = (prev: readonly T[], next: readonly T[]) => {
    if (!isEnabled() || args === null) {
      return;
    }
    pendingGridRows = next;
    recordGridRowsChange(records, prev, next, args.rowKeyGetter as (row: T, index: number) => GridRowKey, trackedColumns);
  };

  const getUnsavedCells = (rowKey: GridRowKey): UnsavedCells | undefined => {
    const record = records.get(rowKey);
    return record?.present ? record.saved : undefined;
  };

  const getSavedValue = (rowKey: GridRowKey, columnKey: string): { value: unknown } | undefined => {
    const saved = getUnsavedCells(rowKey);
    return saved?.has(columnKey) ? { value: saved.get(columnKey) } : undefined;
  };

  // 今の rows(グリッドが出したばかりでまだ描かれていなければそれ。onRowsChange の中で getChanges() を呼んでも新しい値)。
  const currentRows = (): readonly T[] => pendingGridRows ?? args?.rows ?? [];

  const getChanges = (): GridChanges<T> => {
    if (!isEnabled() || records.size === 0 || args === null) {
      return emptyChanges<T>();
    }
    const rows = currentRows();
    const rowKeyGetter = args.rowKeyGetter as (row: T, index: number) => GridRowKey;
    const locate = createRowLocator(rows, rowKeyGetter);
    const found: { index: number; entry: GridChangedRow<T> }[] = [];
    let cellCount = 0;
    for (const [rowKey, record] of records) {
      const index = locate(rowKey, record.index);
      const row = index === undefined ? undefined : rows[index];
      if (index === undefined || row === undefined) {
        continue;
      }
      const columnKeys = resolveUnsavedColumnKeys(row, record.saved, trackedColumns);
      if (columnKeys.length === 0) {
        continue;
      }
      cellCount += columnKeys.length;
      found.push({
        index,
        entry: { rowKey, row, original: buildOriginalRow(row, record.saved, columnKeys, trackedColumns), columnKeys },
      });
    }
    found.sort((a, b) => a.index - b.index);
    return { rows: found.map((item) => item.entry), rowCount: found.length, cellCount };
  };

  const markChangesSaved = (target?: MarkChangesSavedTarget<T>) => {
    if (records.size === 0) {
      return;
    }
    if (target === undefined) {
      records.clear();
    } else if (Array.isArray(target)) {
      for (const rowKey of target as readonly GridRowKey[]) {
        records.delete(rowKey);
      }
    } else {
      // 保存に送った値を保存済みにします。送った後に打ち直したセルは、送った値を保存済みの値にして未保存のまま残します。
      const sent = target as GridChanges<T>;
      const rows = currentRows();
      const locate =
        args?.rowKeyGetter === undefined ? null : createRowLocator(rows, args.rowKeyGetter);
      for (const entry of sent.rows) {
        const record = records.get(entry.rowKey);
        if (!record) {
          continue;
        }
        const index = locate?.(entry.rowKey, record.index);
        const current = index === undefined ? undefined : rows[index];
        const saved = new Map(record.saved);
        for (const columnKey of entry.columnKeys) {
          const column = trackedColumns.get(columnKey);
          if (!column || !saved.has(columnKey)) {
            continue;
          }
          const sentValue = getCellValue(entry.row, column);
          if (current === undefined || Object.is(getCellValue(current, column), sentValue)) {
            saved.delete(columnKey);
          } else {
            saved.set(columnKey, sentValue);
          }
        }
        if (saved.size === 0) {
          records.delete(entry.rowKey);
        } else {
          records.set(entry.rowKey, { ...record, saved });
        }
      }
    }
    publish(true);
  };

  const revert = (targets: readonly RevertTarget[]) => {
    if (!isEnabled() || args === null || !args.applyRows || records.size === 0 || targets.length === 0) {
      return;
    }
    const rowKeyGetter = args.rowKeyGetter as (row: T, index: number) => GridRowKey;
    const columnsByRow = new Map<GridRowKey, Set<string> | null>();
    for (const target of targets) {
      if (!records.has(target.rowKey)) {
        continue;
      }
      if (target.columnKey === undefined) {
        columnsByRow.set(target.rowKey, null);
      } else if (columnsByRow.get(target.rowKey) !== null) {
        const set = columnsByRow.get(target.rowKey) ?? new Set<string>();
        set.add(target.columnKey);
        columnsByRow.set(target.rowKey, set);
      }
    }
    if (columnsByRow.size === 0) {
      return;
    }
    // 書き戻す値があるかを先に見ます(無ければ履歴を積まない)。
    const build = (prev: T[]): T[] | null => {
      const locate = createRowLocator(prev, rowKeyGetter);
      let next: T[] | null = null;
      for (const [rowKey, only] of columnsByRow) {
        const record = records.get(rowKey);
        if (!record) {
          continue;
        }
        const index = locate(rowKey, record.index);
        const row = index === undefined ? undefined : prev[index];
        if (index === undefined || row === undefined) {
          continue;
        }
        let reverted: T = row;
        for (const columnKey of resolveUnsavedColumnKeys(row, record.saved, trackedColumns)) {
          const column = trackedColumns.get(columnKey);
          if (column && (only === null || only.has(columnKey))) {
            reverted = setCellValue(reverted, column, record.saved.get(columnKey));
          }
        }
        if (reverted !== row) {
          next ??= prev.slice();
          next[index] = reverted;
        }
      }
      return next;
    };
    const base = currentRows() as T[];
    if (build(base) === null) {
      return;
    }
    args.applyRows((prev) => build(prev) ?? prev);
  };

  const revertChanges = (rowKeys?: readonly GridRowKey[]) => {
    const keys = rowKeys ?? [...records.keys()];
    revert(keys.map((rowKey) => ({ rowKey })));
  };

  return {
    update,
    noteGridRowsChange,
    getUnsavedCells,
    getSavedValue,
    getChanges,
    markChangesSaved,
    revertChanges,
    revert,
    notifyChanges,
    getTrackedColumns: () => trackedColumns,
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    // 外したとき(StrictMode の付け外しでも呼ばれる)。控えと購読者は残します(付け直すと update が来る)。
    dispose: () => {
      args = null;
    },
  };
};