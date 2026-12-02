// 追加(1.8.0 / 変更の追跡): trackChanges のコントローラです(React 非依存。React 版・Solid 版で共用)。
//   - グリッドの変更は historyController が onGridRowsChange で知らせ(変更の前後の rows)、ここで保存済みの値を控えます
//     (logic/changeTracking の recordGridRowsChange)。外からの rows の差し替えと applyRows の undoable: false は控えません。
//   - update(args) は描いたあとに毎回呼ばれ(レイアウト effect)、描いた rows に控えを合わせて(今の値が戻った列を外す)
//     件数が変わったら購読者へ知らせます。印は描画が控えと描いた行の値から決める(値が保存済みの値と違うセルだけ)ので、
//     控えを合わせる前に描かれても行の値と食い違いません。
//   - 利用側への通知(onChangesChange)は notifyChanges(シェルが passive の effect で毎回呼ぶ。件数が変わったときだけ呼ぶ)。
//   - 変更(1.8.0 の別視点のレビュー CT-R2): グリッドの変更の控えは、親がその rows を描いたときに採ります(それまでは
//     「待ちの控え」。onRowsChange の中の getChanges() と描画の印はこれを見る)。親が rows を変えずに描いた(または
//     0ms の後も rows が来ない)ら待ちを見せなくし、その後に親が別の rows を描いたら捨てます(採らなかった変更を数えない)。
//     待ちを見せている間に親が別の rows を描いた(その場で値を直して戻した)ら採ります。
//   - 保存済みにする(markChangesSaved)と元に戻す(revertChanges)。元に戻すは applyRows(履歴 1 つ・onRowsChange 1 回)。
import type {
  GridChanges,
  GridChangedRow,
  GridChangesSavedTarget,
  GridChangesSummary,
  GridColumn,
  GridRowKey,
} from '../model/gridTypes.unbound';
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
import { createCellWriteDraft, getCellValue, writeCellValue } from '../utils/permissions';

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

// 保存済みにする対象: 行のキーの配列か、保存に送った getChanges() の結果(行を絞った一覧も。送った後に打ち直したセルは未保存のまま)。
export type MarkChangesSavedTarget<T> = readonly GridRowKey[] | GridChangesSavedTarget<T>;

// 元に戻す対象(行全体か、1 つのセル)。
export type RevertTarget = { rowKey: GridRowKey; columnKey?: string | undefined };

export type ChangeTracker<T> = {
  update: (args: ChangeTrackerArgs<T>) => void;
  // historyController の onGridRowsChange(グリッドが出した変更の前後の rows)。
  noteGridRowsChange: (prev: readonly T[], next: readonly T[]) => void;
  // 描画用: 今の rows にある行の控え(無ければ undefined)。変わると別の参照になる。
  getUnsavedCells: (rowKey: GridRowKey) => UnsavedCells | undefined;
  // 追加(1.9.0 の点検 T1-04 / T3-05): 今の rows にある未保存の行のキー(ツリーデータの閉じた親の行番号の点。件数と同じ控え)。
  getUnsavedRowKeys: () => GridRowKey[];
  // 描画用: そのセルの保存済みの値(控えが無ければ undefined。値そのものが undefined のときは has で見分ける)。
  getSavedValue: (rowKey: GridRowKey, columnKey: string) => { value: unknown } | undefined;
  getChanges: () => GridChanges<T>;
  markChangesSaved: (target?: MarkChangesSavedTarget<T>) => void;
  revertChanges: (rowKeys?: readonly GridRowKey[]) => void;
  revert: (targets: readonly RevertTarget[]) => void;
  // 追加(1.8.0 / applyRows の asSaved): 届いた行(サーバーの値)を保存済みの値にして、まだ未保存のセルは今の値を重ねた行を
  //   返します(控えもここで書き換える)。current は今の rows(履歴が最後に渡した行)。効いていなければ届いた行のまま。
  absorbSavedRows: (current: readonly T[], saved: T[]) => T[];
  // 件数が前に知らせたときから変わっていれば callback を呼びます(onChangesChange。描いた後の passive の effect から)。
  //   外したとき(dispose)は、1 件以上を知らせていれば最後の callback に 0 件を知らせます。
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
  // 採った控え(件数と onChangesChange はこれだけを数える)。
  let records: UnsavedRecords = new Map();
  let trackedColumns: Map<string, GridColumn<T>> = new Map();
  let trackedColumnsSource: readonly GridColumn<T>[] | null = null;
  let lastRows: readonly T[] | null = null;
  // グリッドが出して、親がまだ描いていない変更(その rows と、変更を足した控え)。settled = rows の変わらない描き直し
  //   (か 0ms の待ち)の後も来ていない(親が採らなかったか、後で渡す)。settled の間は見せない。
  let pending: { rows: readonly T[]; records: UnsavedRecords; settled: boolean } | null = null;
  let settleTimer: ReturnType<typeof setTimeout> | null = null;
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

  // 最後に知らせた先(外したときに 0 件を知らせる)。
  let lastNotifyCallback: ((summary: GridChangesSummary) => void) | undefined;
  const notifyChanges = (callback: ((summary: GridChangesSummary) => void) | undefined) => {
    lastNotifyCallback = callback;
    const { rowCount, cellCount } = snapshot;
    if (rowCount === lastNotified.rowCount && cellCount === lastNotified.cellCount) {
      return;
    }
    lastNotified = { rowCount, cellCount };
    callback?.({ rowCount, cellCount });
  };

  const clearSettleTimer = () => {
    if (settleTimer !== null) {
      clearTimeout(settleTimer);
      settleTimer = null;
    }
  };

  const clearAll = () => {
    pending = null;
    clearSettleTimer();
    if (records.size === 0) {
      return;
    }
    records = new Map();
    publish(true);
  };

  // 見せる rows と控え(待ちを見せている間はそれ。onRowsChange の中で呼んでも新しい値)。
  const current = (): { rows: readonly T[]; records: UnsavedRecords } =>
    pending !== null && !pending.settled ? pending : { rows: args?.rows ?? [], records };

  const update = (next: ChangeTrackerArgs<T>) => {
    args = next;
    if (!isEnabled()) {
      lastRows = next.rows;
      clearAll();
      return;
    }
    const rowKeyGetter = next.rowKeyGetter as (row: T, index: number) => GridRowKey;
    const columnsChanged = next.columns !== trackedColumnsSource;
    let columnsDiffer = false;
    if (columnsChanged) {
      trackedColumnsSource = next.columns;
      const resolved = resolveTrackedColumns(next.columns);
      // 変更(1.8.0 の別視点のレビュー CT-R3): columns から外した列の控えは捨てずに数え続けます(前の列の定義で比べる。
      //   戻すと印も戻る)。外している間に捨てると、直した値が保存も未保存の印もされないまま残っていました。
      if (records.size > 0 || pending !== null) {
        for (const [columnKey, column] of trackedColumns) {
          if (!resolved.has(columnKey) && isColumnInRecords(columnKey)) {
            resolved.set(columnKey, column);
          }
        }
      }
      columnsDiffer = !isSameTrackedColumns(trackedColumns, resolved);
      trackedColumns = resolved;
    }
    const rowsChanged = next.rows !== lastRows;
    let fromGrid = !rowsChanged;
    if (pending !== null) {
      if (!rowsChanged) {
        // グリッドだけが描き直した(親はまだ rows を変えていない)。
        pending.settled = true;
      } else {
        if (next.rows === pending.rows || !pending.settled) {
          // 親が採った(か、その場で直して戻した)。
          records = pending.records;
          fromGrid = next.rows === pending.rows;
        }
        pending = null;
        clearSettleTimer();
      }
    }
    if (!rowsChanged && !columnsChanged) {
      return;
    }
    lastRows = next.rows;
    const changed = reconcileUnsavedRecords(records, next.rows, rowKeyGetter, trackedColumns, fromGrid);
    // 列が変わったときも、控えがあり比べ方が変わったなら描画に読み直させます(比べる列 = getTrackedColumns() が替わるため)。
    //   採った控えは描画が待ちの控えとして読んだものと同じなので、それだけでは読み直させません(件数が変われば知らせる)。
    publish(changed || (columnsDiffer && records.size > 0));
  };

  const isColumnInRecords = (columnKey: string): boolean => {
    for (const map of pending === null ? [records] : [records, pending.records]) {
      for (const record of map.values()) {
        if (record.saved.has(columnKey)) {
          return true;
        }
      }
    }
    return false;
  };

  const noteGridRowsChange = (prev: readonly T[], next: readonly T[]) => {
    if (!isEnabled() || args === null) {
      return;
    }
    // 前の待ちに重ねます(履歴は採られていない前の rows に重ねて出すので、それと合わせる)。
    const nextRecords: UnsavedRecords = new Map(pending?.records ?? records);
    recordGridRowsChange(nextRecords, prev, next, args.rowKeyGetter as (row: T, index: number) => GridRowKey, trackedColumns);
    pending = { rows: next, records: nextRecords, settled: false };
    // rows の変わらない描き直しが来ない場合(Solid 版は rows が変わらなければ update を呼ばない)に備えて、0ms 後にも見ます。
    clearSettleTimer();
    settleTimer = setTimeout(() => {
      settleTimer = null;
      if (pending !== null && args?.rows !== pending.rows) {
        pending.settled = true;
      }
    }, 0);
  };

  const getUnsavedCells = (rowKey: GridRowKey): UnsavedCells | undefined => {
    const record = current().records.get(rowKey);
    return record?.present ? record.saved : undefined;
  };

  const getUnsavedRowKeys = (): GridRowKey[] => {
    const keys: GridRowKey[] = [];
    for (const [key, record] of current().records) {
      if (record.present) {
        keys.push(key);
      }
    }
    return keys;
  };

  const getSavedValue = (rowKey: GridRowKey, columnKey: string): { value: unknown } | undefined => {
    const saved = getUnsavedCells(rowKey);
    return saved?.has(columnKey) ? { value: saved.get(columnKey) } : undefined;
  };

  const getChanges = (): GridChanges<T> => {
    const view = current();
    if (!isEnabled() || view.records.size === 0 || args === null) {
      return emptyChanges<T>();
    }
    const { rows } = view;
    const rowKeyGetter = args.rowKeyGetter as (row: T, index: number) => GridRowKey;
    const locate = createRowLocator(rows, rowKeyGetter);
    const found: { index: number; entry: GridChangedRow<T> }[] = [];
    let cellCount = 0;
    for (const [rowKey, record] of view.records) {
      if (!record.present) {
        continue;
      }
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

  // 保存に送った値を保存済みにします(1 つの控えへ)。今の値が送った値と同じなら控えを外し、違えば(送った後に打ち直した /
  //   元に戻した)送った値を保存済みの値にして未保存のまま残します。
  //   変更(1.8.0 の別視点のレビュー CT-R1): 送った後に元の値へ戻して控えが消えた列(と行)も、送った値と違えば控えを作り直します
  //   (サーバーは送った値のままなのに、印も getChanges() も無くなっていた)。
  const markSentSaved = (map: UnsavedRecords, rows: readonly T[], sent: GridChangesSavedTarget<T>) => {
    const rowKeyGetter = args?.rowKeyGetter;
    const locate = rowKeyGetter === undefined ? null : createRowLocator(rows, rowKeyGetter);
    for (const entry of sent.rows) {
      const record = map.get(entry.rowKey);
      const index = locate?.(entry.rowKey, record?.index ?? 0);
      const row = index === undefined ? undefined : rows[index];
      const saved = new Map(record?.saved);
      for (const columnKey of entry.columnKeys) {
        const column = trackedColumns.get(columnKey);
        if (!column) {
          continue;
        }
        const sentValue = getCellValue(entry.row, column);
        if (row === undefined || Object.is(getCellValue(row, column), sentValue)) {
          saved.delete(columnKey);
        } else {
          saved.set(columnKey, sentValue);
        }
      }
      if (saved.size === 0) {
        map.delete(entry.rowKey);
      } else {
        map.set(entry.rowKey, { saved, index: index ?? record?.index ?? 0, present: record?.present ?? true });
      }
    }
  };

  const markChangesSaved = (target?: MarkChangesSavedTarget<T>) => {
    if (records.size === 0 && pending === null && (target === undefined || Array.isArray(target))) {
      return;
    }
    const maps: { map: UnsavedRecords; rows: readonly T[] }[] = [{ map: records, rows: args?.rows ?? [] }];
    if (pending !== null) {
      maps.push({ map: pending.records, rows: pending.rows });
    }
    for (const { map, rows } of maps) {
      if (target === undefined) {
        map.clear();
      } else if (Array.isArray(target)) {
        for (const rowKey of target as readonly GridRowKey[]) {
          map.delete(rowKey);
        }
      } else {
        markSentSaved(map, rows, target as GridChangesSavedTarget<T>);
      }
    }
    publish(true);
  };

  const revert = (targets: readonly RevertTarget[]) => {
    const view = current();
    if (!isEnabled() || args === null || !args.applyRows || view.records.size === 0 || targets.length === 0) {
      return;
    }
    const rowKeyGetter = args.rowKeyGetter as (row: T, index: number) => GridRowKey;
    const columnsByRow = new Map<GridRowKey, Set<string> | null>();
    for (const target of targets) {
      if (!view.records.has(target.rowKey)) {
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
    const savedRecords = view.records;
    // 行ごとに書き戻す列(未保存の列のうち対象のもの)。
    const revertColumnsOf = (row: T, saved: UnsavedCells, only: Set<string> | null): string[] =>
      resolveUnsavedColumnKeys(row, saved, trackedColumns).filter(
        (columnKey) => trackedColumns.has(columnKey) && (only === null || only.has(columnKey)),
      );
    const build = (prev: T[], dryRun: boolean): T[] | null => {
      const locate = createRowLocator(prev, rowKeyGetter);
      let next: T[] | null = null;
      for (const [rowKey, only] of columnsByRow) {
        const record = savedRecords.get(rowKey);
        if (!record) {
          continue;
        }
        const index = locate(rowKey, record.index);
        const row = index === undefined ? undefined : prev[index];
        if (index === undefined || row === undefined) {
          continue;
        }
        const columnKeys = revertColumnsOf(row, record.saved, only);
        if (columnKeys.length === 0) {
          continue;
        }
        // 変更(1.8.0 の実アプリでの点検 C6-01): 書き戻す値があるかを先に見るときは行を作らず(作ると幅の広い行で 2 倍かかる)、
        //   作るときも行を写すのは 1 回だけ。
        if (dryRun) {
          return prev;
        }
        const draft = createCellWriteDraft(row);
        for (const columnKey of columnKeys) {
          const column = trackedColumns.get(columnKey);
          if (column) {
            writeCellValue(draft, column, record.saved.get(columnKey));
          }
        }
        if (draft.row !== row) {
          next ??= prev.slice();
          next[index] = draft.row;
        }
      }
      return next;
    };
    // 書き戻す値があるかを先に見ます(無ければ履歴を積まない)。
    if (build(view.rows as T[], true) === null) {
      return;
    }
    args.applyRows((prev) => build(prev, false) ?? prev);
  };

  // 届いた行を保存済みの値として取り込みます(applyRows の asSaved)。控えのある行の未保存の列だけを見て、
  //   - 今の値が届いた値と同じ → 保存できた(控えを外す)
  //   - 違う → 届いた値を保存済みの値にして、今の値を重ねる(直している途中の値を残す。取り消すと届いた値に戻る)
  //   今の値が保存済みの値と同じ列(もう未保存でない)は外します。控えの無い行と列は届いた値のまま(印は付かない)。
  //   届いた行に無い行の控えは、描いたとき(外からの差し替え)に捨てます。
  const absorbSavedRows = (currentRows: readonly T[], savedRows: T[]): T[] => {
    const view = current();
    if (!isEnabled() || args === null || view.records.size === 0) {
      return savedRows;
    }
    const rowKeyGetter = args.rowKeyGetter as (row: T, index: number) => GridRowKey;
    const locate = createRowLocator(currentRows, rowKeyGetter);
    const nextRecords: UnsavedRecords = new Map(view.records);
    let result: T[] | null = null;
    for (let i = 0; i < savedRows.length; i += 1) {
      const savedRow = savedRows[i];
      if (savedRow === undefined) {
        continue;
      }
      const key = rowKeyGetter(savedRow, i);
      const record = nextRecords.get(key);
      if (!record?.present) {
        continue;
      }
      const index = locate(key, record.index);
      const row = index === undefined ? undefined : currentRows[index];
      if (row === undefined) {
        continue;
      }
      const merged = createCellWriteDraft(savedRow);
      const saved = new Map(record.saved);
      for (const [columnKey, savedValue] of record.saved) {
        const column = trackedColumns.get(columnKey);
        const value = column ? getCellValue(row, column) : undefined;
        if (!column || Object.is(value, savedValue) || Object.is(value, getCellValue(savedRow, column))) {
          saved.delete(columnKey);
          continue;
        }
        saved.set(columnKey, getCellValue(savedRow, column));
        writeCellValue(merged, column, value);
      }
      if (saved.size === 0) {
        nextRecords.delete(key);
      } else {
        nextRecords.set(key, { saved, index: i, present: true });
      }
      if (merged.row !== savedRow) {
        result ??= savedRows.slice();
        result[i] = merged.row;
      }
    }
    // 待ちの控え(まだ描かれていないグリッドの変更)は current の行に入っているので、ここで採って一緒に書き換えます。
    records = nextRecords;
    pending = null;
    clearSettleTimer();
    publish(true);
    return result ?? savedRows;
  };

  const revertChanges = (rowKeys?: readonly GridRowKey[]) => {
    const keys = rowKeys ?? [...current().records.keys()];
    revert(keys.map((rowKey) => ({ rowKey })));
  };

  return {
    update,
    noteGridRowsChange,
    getUnsavedCells,
    getUnsavedRowKeys,
    getSavedValue,
    getChanges,
    markChangesSaved,
    revertChanges,
    revert,
    absorbSavedRows,
    notifyChanges,
    getTrackedColumns: () => trackedColumns,
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    // 外したとき(StrictMode の付け外しでも呼ばれる)。控え・最後の rows と列・購読者は残します(付け直すと update が来る)。
    //   変更(1.8.0 の別視点のレビュー CT-R4): 最後に渡された引数も残します(外したグリッドのハンドルの getChanges() は外した
    //   ときの値を返す = ほかの読むメソッドと同じ。書き換えるメソッドはハンドルの側が止める)。
    //   変更(1.8.0 の実アプリでの点検 C1-03): 前に 1 件以上を知らせていたら、0 件を知らせます(作り直したグリッドは 0 件から
    //   なので、親が持つ件数を 0 に戻す。StrictMode の付け直しでは、続く描いた後の notifyChanges が今の件数を知らせ直す)。
    dispose: () => {
      clearSettleTimer();
      if (lastNotified.rowCount !== 0 || lastNotified.cellCount !== 0) {
        lastNotified = { rowCount: 0, cellCount: 0 };
        lastNotifyCallback?.({ rowCount: 0, cellCount: 0 });
      }
    },
  };
};

// 比べる列の表が同じか(キーの並びと、値の読み書きの関数が同じ。列のオブジェクトが描くたびに作り直されても、比べ方が
//   同じなら描画に読み直させない)。
const isSameTrackedColumns = <T,>(a: ReadonlyMap<string, GridColumn<T>>, b: ReadonlyMap<string, GridColumn<T>>): boolean => {
  if (a.size !== b.size) {
    return false;
  }
  const bEntries = b.entries();
  for (const [key, column] of a) {
    const next = bEntries.next();
    if (next.done) {
      return false;
    }
    const [otherKey, other] = next.value;
    if (key !== otherKey || column.getValue !== other.getValue || column.setValue !== other.setValue) {
      return false;
    }
  }
  return true;
};