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
//   - 追加(1.10.0 / trackChanges={{ rows: true }}): グリッドの変更で足した行と消した行も控えます(logic/changeTracking の
//     recordGridRowsAddRemove。セルの控えと同じく待ちの控えに入れ、親が描いたら採る)。足した行はセルの未保存に数えません。
import type {
  GridAddedRow,
  GridChanges,
  GridChangedRow,
  GridChangesSavedTarget,
  GridChangesSummary,
  GridColumn,
  GridRowKey,
} from '../model/gridTypes.unbound';
import {
  buildOriginalRow,
  cloneRowChangeRecords,
  countUnsaved,
  createRowChangeRecords,
  createRowLocator,
  insertRowsAfterAnchors,
  isRowChangeRecordsEmpty,
  reconcileRowChangeRecords,
  reconcileUnsavedRecords,
  recordGridRowsAddRemove,
  recordGridRowsChange,
  resolveTrackedColumns,
  resolveUnsavedColumnKeys,
  type RowChangeRecords,
  type UnsavedCells,
  type UnsavedRecords,
} from '../logic/changeTracking';
import { createCellWriteDraft, getCellValue, writeCellValue } from '../utils/permissions';
import { isSameCellValue } from '../logic/multiSelect';
import type { RowDiffer } from './rowDiffer';
import type { BaselineIndex, RowDiffResult } from '../logic/rowDiff';

export type ChangeTrackerArgs<T> = {
  // trackChanges && clientSide && rowKeyGetter あり(シェルが決める)。
  enabled: boolean;
  rows: T[];
  // 列の定義(隠した列も含む。比べる列はこの中の計算列でないもの)。
  columns: readonly GridColumn<T>[];
  rowKeyGetter: ((row: T, index: number) => GridRowKey) | undefined;
  // 元に戻すの書き込み口(historyController の applyRows。履歴に積む)。onRowsChange が無ければ undefined。
  applyRows: ((next: (prev: T[]) => T[]) => void) | undefined;
  // 追加(1.10.0): 行の追加と削除も追うか(trackChanges={{ rows: true }})。省略は false。
  trackRows?: boolean | undefined;
  // 追加(1.13.0 / 差分の表示): 比べる相手の行(trackChanges の baseline)と、突き合わせのランナーを作る関数(機能の部品
  //   diffView の createRowDiffer。無ければ baseline は効かない)。baseline があるときは控えの代わりに baseline と比べた結果を
  //   見せ(保存済みの値 = baseline の値)、行の追加と削除もキーの比較で決まります(trackRows に関係なく追う)。
  baseline?: readonly T[] | undefined;
  createRowDiffer?: (() => RowDiffer<T>) | undefined;
};

export type ChangeTrackerSnapshot = {
  // 控えが変わるたびに増える(描画が控えを読み直す合図)。
  version: number;
  rowCount: number;
  cellCount: number;
  // 追加(1.10.0): 足した行と消した行の数(行を追っていなければ 0)。
  addedCount: number;
  removedCount: number;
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
  //   変更(1.10.0): グリッドで足した行も入れます。
  getUnsavedRowKeys: () => GridRowKey[];
  // 追加(1.10.0): グリッドで足した行か(行の「追加」の印。trackChanges={{ rows: true }} のときだけ true になりうる)。
  isAddedRow: (rowKey: GridRowKey) => boolean;
  // 件数(onChangesChange と slotContext.unsavedChanges の形。行を追っていなければ addedCount / removedCount を入れない)。
  getSummary: () => GridChangesSummary;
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
  // 追加(1.13.0 / 差分の表示): baseline と比べた結果と baseline のキーの索引(baseline でなければ null)。行パイプラインの差分の段
  //   (changedOnly / showRemoved)が使います。結果は比べ終えた最後のもの(時間分割の途中は前の結果)。
  //   running は続きを後で比べている間 true。
  getDiff?: (() => { result: RowDiffResult<T> | null; baselineIndex: BaselineIndex<T> | null; running: boolean } | null) | undefined;
};

// 空の一覧(呼ぶたびに作る = 利用側が中身を書き換えても次に影響しない)。行を追っているときは added / removed も入れます。
const emptyChanges = <T,>(trackRows: boolean): GridChanges<T> =>
  trackRows
    ? { rows: [], rowCount: 0, cellCount: 0, added: [], removed: [], addedCount: 0, removedCount: 0 }
    : { rows: [], rowCount: 0, cellCount: 0 };

// 型だけの宣言です(ブラウザに process は無く、利用側のバンドラが process.env.NODE_ENV を文字列へ置き換える)。
declare const process: { env: { NODE_ENV?: string } };

// 追加(1.13.0): baseline と比べているときの保存済みにする呼び出し(何もしない)。開発時にグリッドごと・1 つの呼び方につき 1 回
//   (控えは changeTracker ごと)。
const warnBaselineSave = (warned: Set<string>, call: string) => {
  if (process.env.NODE_ENV === 'production' || warned.has(call)) {
    return;
  }
  warned.add(call);
  // 変更(1.13.0 の実アプリでの点検 RD5-09): applyRows は行を反映し、asSaved だけを使わない(「何もしません」と読めた)。
  const applyRows = call.startsWith('applyRows');
  console.warn(
    `[spreadsheet-grid] trackChanges の baseline を渡した表では ${applyRows ? `${call} の asSaved は効きません(行は反映します。` : `${call} は何もしません(`}保存済みの値は baseline の値です。保存したら baseline を新しい行にします)。\n` +
      `[spreadsheet-grid] ${applyRows ? `${call}: asSaved has no effect (the rows are applied)` : `${call} does nothing`} while trackChanges.baseline is set (the saved values are the baseline's values; pass the saved rows as the new baseline instead).`,
  );
};

const ZERO_SNAPSHOT_COUNTS = { rowCount: 0, cellCount: 0, addedCount: 0, removedCount: 0 };
type SnapshotCounts = typeof ZERO_SNAPSHOT_COUNTS;
const sameCounts = (a: SnapshotCounts, b: SnapshotCounts): boolean =>
  a.rowCount === b.rowCount && a.cellCount === b.cellCount && a.addedCount === b.addedCount && a.removedCount === b.removedCount;

export const createChangeTracker = <T,>(): ChangeTracker<T> => {
  let args: ChangeTrackerArgs<T> | null = null;
  // 追加(1.13.0): baseline のときの保存済みにする呼び出しの警告を出した呼び方。
  const warnedBaselineSaves = new Set<string>();
  // 採った控え(件数と onChangesChange はこれだけを数える)。
  let records: UnsavedRecords = new Map();
  // 追加(1.10.0): 採った行の控え(足した行と消した行)。
  let rowChanges: RowChangeRecords<T> = createRowChangeRecords<T>();
  let trackedColumns: Map<string, GridColumn<T>> = new Map();
  let trackedColumnsSource: readonly GridColumn<T>[] | null = null;
  let lastRows: readonly T[] | null = null;
  // グリッドが出して、親がまだ描いていない変更(その rows と、変更を足した控え)。settled = rows の変わらない描き直し
  //   (か 0ms の待ち)の後も来ていない(親が採らなかったか、後で渡す)。settled の間は見せない。
  let pending: {
    rows: readonly T[];
    records: UnsavedRecords;
    rowChanges: RowChangeRecords<T>;
    settled: boolean;
  } | null = null;
  let settleTimer: ReturnType<typeof setTimeout> | null = null;
  let snapshot: ChangeTrackerSnapshot = { version: 0, ...ZERO_SNAPSHOT_COUNTS };
  let lastNotified: SnapshotCounts = { ...ZERO_SNAPSHOT_COUNTS };
  const listeners = new Set<() => void>();

  const isEnabled = (): boolean => args !== null && args.enabled && args.rowKeyGetter !== undefined;
  // 追加(1.13.0): baseline と比べているか(突き合わせのランナーがあるときだけ)。
  let differ: RowDiffer<T> | null = null;
  let unsubscribeDiffer: (() => void) | null = null;
  // 追加(1.13.0 の実アプリでの点検 RD3-01): baseline と比べているときに、グリッドが onRowsChange で出した新しい行(親が rows を
  //   描くまで。onRowsChange の中の getChanges() はこの行と比べた結果を返す)。親が採らずに描いたら(rows の変わらない描き直し /
  //   0ms 後)見せない(1.8.0 の待ちの控えと同じ決まり)。
  let baselinePending: { rows: readonly T[]; settled: boolean } | null = null;
  const isBaselineMode = (): boolean =>
    isEnabled() && args?.baseline !== undefined && args.createRowDiffer !== undefined;
  const isTrackingRows = (): boolean => isEnabled() && (args?.trackRows === true || isBaselineMode());
  // baseline と比べた結果(まだ無ければ空)。
  const EMPTY_RECORDS: UnsavedRecords = new Map();
  const emptyRowChanges = createRowChangeRecords<T>();
  const diffView = (): { rows: readonly T[]; records: UnsavedRecords; rowChanges: RowChangeRecords<T> } => {
    const result = differ?.current() ?? null;
    return {
      rows: args?.rows ?? [],
      records: result?.records ?? EMPTY_RECORDS,
      rowChanges: result?.rowChanges ?? emptyRowChanges,
    };
  };
  // 読み出しの前に、続けている突き合わせを終えます。
  const flushDiff = () => {
    if (isBaselineMode()) {
      differ?.flush();
    }
  };

  const publish = (bump: boolean) => {
    const view = isBaselineMode() ? diffView() : { records, rowChanges };
    const counts = {
      ...countUnsaved(view.records),
      addedCount: view.rowChanges.added.size,
      removedCount: view.rowChanges.removed.size,
    };
    if (!bump && sameCounts(counts, snapshot)) {
      return;
    }
    snapshot = { version: snapshot.version + 1, ...counts };
    for (const listener of [...listeners]) {
      listener();
    }
  };

  // 知らせる件数の形(行を追っていなければ 1.9 までと同じ { rowCount, cellCount })。
  const toSummary = (counts: SnapshotCounts, trackRows: boolean): GridChangesSummary =>
    trackRows
      ? { ...counts }
      : { rowCount: counts.rowCount, cellCount: counts.cellCount };

  const getSummary = (): GridChangesSummary => toSummary(snapshot, isTrackingRows());

  // 最後に知らせた先(外したときに 0 件を知らせる)。
  let lastNotifyCallback: ((summary: GridChangesSummary) => void) | undefined;
  let lastNotifiedTrackRows = false;
  const notifyChanges = (callback: ((summary: GridChangesSummary) => void) | undefined) => {
    lastNotifyCallback = callback;
    const counts: SnapshotCounts = {
      rowCount: snapshot.rowCount,
      cellCount: snapshot.cellCount,
      addedCount: snapshot.addedCount,
      removedCount: snapshot.removedCount,
    };
    if (sameCounts(counts, lastNotified)) {
      return;
    }
    lastNotified = counts;
    lastNotifiedTrackRows = isTrackingRows();
    callback?.(toSummary(counts, lastNotifiedTrackRows));
  };

  const clearSettleTimer = () => {
    if (settleTimer !== null) {
      clearTimeout(settleTimer);
      settleTimer = null;
    }
  };

  const clearAll = () => {
    pending = null;
    baselinePending = null;
    clearSettleTimer();
    if (records.size === 0 && isRowChangeRecordsEmpty(rowChanges)) {
      return;
    }
    records = new Map();
    rowChanges = createRowChangeRecords<T>();
    publish(true);
  };

  // 見せる rows と控え(待ちを見せている間はそれ。onRowsChange の中で呼んでも新しい値)。
  const current = (): { rows: readonly T[]; records: UnsavedRecords; rowChanges: RowChangeRecords<T> } =>
    isBaselineMode()
      ? diffView()
      : pending !== null && !pending.settled
        ? pending
        : { rows: args?.rows ?? [], records, rowChanges };

  // 追加(1.13.0): baseline と比べるとき(update の続き)。控えと待ちは使わず、突き合わせのランナーへ渡します。
  const updateBaseline = (next: ChangeTrackerArgs<T>, columnsDiffer: boolean) => {
    pending = null;
    if (baselinePending !== null) {
      if (next.rows === lastRows) {
        // グリッドだけが描き直した(親はまだ rows を変えていない)。
        baselinePending.settled = true;
      } else {
        baselinePending = null;
        clearSettleTimer();
      }
    } else {
      clearSettleTimer();
    }
    records = new Map();
    rowChanges = createRowChangeRecords<T>();
    lastRows = next.rows;
    if (differ === null) {
      differ = (next.createRowDiffer as () => RowDiffer<T>)();
      unsubscribeDiffer = differ.subscribe(() => publish(true));
    }
    const wasRunning = differ.isRunning();
    const changed = differ.update({
      rows: next.rows,
      baseline: next.baseline as readonly T[],
      rowKeyGetter: next.rowKeyGetter as (row: T, index: number) => GridRowKey,
      trackedColumns,
    });
    // 続きを後で比べ始めた / やめたときも知らせます(下部バーの「比べています…」)。
    publish(changed || columnsDiffer || differ.isRunning() !== wasRunning);
  };

  const update = (next: ChangeTrackerArgs<T>) => {
    args = next;
    if (!isEnabled()) {
      lastRows = next.rows;
      clearAll();
      return;
    }
    // 追加(1.10.0): 行を追わなくなったら、行の控えを捨てます(セルの控えは残す)。
    let rowsDropped = false;
    if (next.trackRows !== true && !isRowChangeRecordsEmpty(rowChanges)) {
      rowChanges = createRowChangeRecords<T>();
      rowsDropped = true;
    }
    if (next.trackRows !== true && pending !== null && !isRowChangeRecordsEmpty(pending.rowChanges)) {
      pending.rowChanges = createRowChangeRecords<T>();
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
    if (isBaselineMode()) {
      updateBaseline(next, columnsDiffer);
      return;
    }
    // 追加(1.13.0): baseline をやめたら、比べた結果を見せなくなります(前の rows から控え直す)。
    if (differ !== null) {
      unsubscribeDiffer?.();
      unsubscribeDiffer = null;
      differ.dispose();
      differ = null;
      baselinePending = null;
      lastRows = next.rows;
      publish(true);
      return;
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
          rowChanges = pending.rowChanges;
          fromGrid = next.rows === pending.rows;
        }
        pending = null;
        clearSettleTimer();
      }
    }
    if (!rowsChanged && !columnsChanged) {
      if (rowsDropped) {
        publish(true);
      }
      return;
    }
    lastRows = next.rows;
    const changed = reconcileUnsavedRecords(records, next.rows, rowKeyGetter, trackedColumns, fromGrid);
    const rowsChangedRecords = rowsChanged && reconcileRowChangeRecords(rowChanges, next.rows, rowKeyGetter);
    // 列が変わったときも、控えがあり比べ方が変わったなら描画に読み直させます(比べる列 = getTrackedColumns() が替わるため)。
    //   採った控えは描画が待ちの控えとして読んだものと同じなので、それだけでは読み直させません(件数が変われば知らせる)。
    publish(changed || rowsDropped || rowsChangedRecords || (columnsDiffer && records.size > 0));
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
    // 変更(1.13.0): baseline と比べているときは控えない(描いた rows と baseline を比べる)。親が描くまでの新しい行だけを覚えます
    //   (RD3-01)。
    if (isEnabled() && args !== null && isBaselineMode()) {
      baselinePending = { rows: next, settled: false };
      clearSettleTimer();
      settleTimer = setTimeout(() => {
        settleTimer = null;
        if (baselinePending !== null && args?.rows !== baselinePending.rows) {
          baselinePending.settled = true;
        }
      }, 0);
      return;
    }
    if (!isEnabled() || args === null) {
      return;
    }
    // 前の待ちに重ねます(履歴は採られていない前の rows に重ねて出すので、それと合わせる)。
    const rowKeyGetter = args.rowKeyGetter as (row: T, index: number) => GridRowKey;
    const nextRecords: UnsavedRecords = new Map(pending?.records ?? records);
    const baseRowChanges = pending?.rowChanges ?? rowChanges;
    let nextRowChanges = baseRowChanges;
    if (args.trackRows === true) {
      // 追加(1.10.0): 足した行と消した行を先に控え、足した行はセルの控えに入れません。
      nextRowChanges = cloneRowChangeRecords(baseRowChanges);
      recordGridRowsAddRemove(nextRowChanges, nextRecords, prev, next, rowKeyGetter, trackedColumns);
    }
    recordGridRowsChange(
      nextRecords,
      prev,
      next,
      rowKeyGetter,
      trackedColumns,
      nextRowChanges.added.size > 0 ? nextRowChanges.added : undefined,
    );
    pending = { rows: next, records: nextRecords, rowChanges: nextRowChanges, settled: false };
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
    const view = current();
    const keys: GridRowKey[] = [];
    for (const [key, record] of view.records) {
      if (record.present) {
        keys.push(key);
      }
    }
    for (const key of view.rowChanges.added.keys()) {
      keys.push(key);
    }
    return keys;
  };

  const isAddedRow = (rowKey: GridRowKey): boolean => current().rowChanges.added.has(rowKey);

  const getSavedValue = (rowKey: GridRowKey, columnKey: string): { value: unknown } | undefined => {
    const saved = getUnsavedCells(rowKey);
    return saved?.has(columnKey) ? { value: saved.get(columnKey) } : undefined;
  };

  const getChanges = (): GridChanges<T> => {
    flushDiff();
    // 追加(1.13.0 の実アプリでの点検 RD3-01): onRowsChange の中(親が描く前)なら、出した新しい行と比べた結果。
    const peeked =
      isBaselineMode() && differ !== null && baselinePending !== null && !baselinePending.settled
        ? differ.peek(baselinePending.rows)
        : null;
    const view = peeked !== null ? { rows: peeked.rows, records: peeked.records, rowChanges: peeked.rowChanges } : current();
    const trackRows = isTrackingRows();
    if (!isEnabled() || args === null || (view.records.size === 0 && isRowChangeRecordsEmpty(view.rowChanges))) {
      return emptyChanges<T>(trackRows);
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
    const changes: GridChanges<T> = { rows: found.map((item) => item.entry), rowCount: found.length, cellCount };
    if (!trackRows) {
      return changes;
    }
    // 追加(1.10.0): 足した行(今の rows の並び)と消した行(消した順。消す前の保存済みの値)。
    const added: { index: number; entry: GridAddedRow<T> }[] = [];
    for (const [rowKey, record] of view.rowChanges.added) {
      const index = locate(rowKey, record.index);
      const row = index === undefined ? undefined : rows[index];
      if (index !== undefined && row !== undefined) {
        added.push({ index, entry: { rowKey, row } });
      }
    }
    added.sort((a, b) => a.index - b.index);
    const removed = [...view.rowChanges.removed].map(([rowKey, record]) => ({ rowKey, row: record.row }));
    return {
      ...changes,
      added: added.map((item) => item.entry),
      removed,
      addedCount: added.length,
      removedCount: removed.length,
    };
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
        if (row === undefined || isSameCellValue(column, row, getCellValue(row, column), sentValue)) {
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

  // 追加(1.10.0): 保存に送った足した行を保存済みにします。送った後に直した列は、送った値を保存済みの値にしたセルの控えとして
  //   残します(セルの markSentSaved と同じ考え)。
  //   変更(1.10.0 の別視点のレビュー RA-3): 送った後に消した行(サーバーには残る)は「消した行」にします(送った行の値で)。
  const markAddedSaved = (
    map: UnsavedRecords,
    changes: RowChangeRecords<T>,
    rows: readonly T[],
    sent: NonNullable<GridChangesSavedTarget<T>['added']>,
  ) => {
    const rowKeyGetter = args?.rowKeyGetter;
    const locate = rowKeyGetter === undefined ? null : createRowLocator(rows, rowKeyGetter);
    for (const entry of sent) {
      const record = changes.added.get(entry.rowKey);
      changes.added.delete(entry.rowKey);
      const index = locate?.(entry.rowKey, record?.index ?? rows.length);
      const row = index === undefined ? undefined : rows[index];
      if (row === undefined) {
        if (record === undefined && locate !== null && isTrackingRows() && !changes.removed.has(entry.rowKey)) {
          const last = rows[rows.length - 1];
          changes.removed.set(entry.rowKey, {
            row: entry.row,
            index: rows.length,
            afterKey: last === undefined || rowKeyGetter === undefined ? null : rowKeyGetter(last, rows.length - 1),
          });
          map.delete(entry.rowKey);
        }
        continue;
      }
      if (record === undefined || row === entry.row) {
        continue;
      }
      const saved = new Map<string, unknown>();
      for (const [columnKey, column] of trackedColumns) {
        const sentValue = getCellValue(entry.row, column);
        if (!isSameCellValue(column, row, getCellValue(row, column), sentValue)) {
          saved.set(columnKey, sentValue);
        }
      }
      if (saved.size > 0) {
        map.set(entry.rowKey, { saved, index: index ?? record.index, present: true });
      }
    }
  };

  // 追加(1.10.0 の別視点のレビュー RA-3 / RA-4): 保存に送った消した行を保存済みにします。セルの控えも消します(消した行を
  //   保存した後に元に戻すと、「追加」と「セルの変更」の両方に数えていた)。送った後に元に戻して今の rows にある行
  //   (サーバーでは消えた)は「足した行」にします。
  const markRemovedSaved = (
    map: UnsavedRecords,
    changes: RowChangeRecords<T>,
    rows: readonly T[],
    sent: NonNullable<GridChangesSavedTarget<T>['removed']>,
  ) => {
    const rowKeyGetter = args?.rowKeyGetter;
    const locate = rowKeyGetter === undefined ? null : createRowLocator(rows, rowKeyGetter);
    for (const entry of sent) {
      const wasRemoved = changes.removed.delete(entry.rowKey);
      const index = locate?.(entry.rowKey, 0);
      if (wasRemoved || index === undefined || rows[index] === undefined) {
        map.delete(entry.rowKey);
      } else if (isTrackingRows()) {
        map.delete(entry.rowKey);
        changes.added.set(entry.rowKey, { index });
      }
    }
  };

  const markChangesSaved = (target?: MarkChangesSavedTarget<T>) => {
    // 追加(1.13.0): baseline と比べているときは baseline が正なので何もしません(開発時に警告)。
    if (isBaselineMode()) {
      warnBaselineSave(warnedBaselineSaves, 'markChangesSaved()');
      return;
    }
    if (
      records.size === 0 &&
      isRowChangeRecordsEmpty(rowChanges) &&
      pending === null &&
      (target === undefined || Array.isArray(target))
    ) {
      return;
    }
    const maps: { map: UnsavedRecords; changes: RowChangeRecords<T>; rows: readonly T[] }[] = [
      { map: records, changes: rowChanges, rows: args?.rows ?? [] },
    ];
    if (pending !== null) {
      maps.push({ map: pending.records, changes: pending.rowChanges, rows: pending.rows });
    }
    for (const { map, changes, rows } of maps) {
      if (target === undefined) {
        map.clear();
        changes.added.clear();
        changes.removed.clear();
      } else if (Array.isArray(target)) {
        for (const rowKey of target as readonly GridRowKey[]) {
          map.delete(rowKey);
          changes.added.delete(rowKey);
          changes.removed.delete(rowKey);
        }
      } else {
        const sent = target as GridChangesSavedTarget<T>;
        markSentSaved(map, rows, sent);
        if (sent.added) {
          markAddedSaved(map, changes, rows, sent.added);
        }
        markRemovedSaved(map, changes, rows, sent.removed ?? []);
      }
    }
    publish(true);
  };

  const revert = (targets: readonly RevertTarget[]) => {
    revertWith(targets, [], []);
  };

  // セルの控えを保存済みの値へ戻し、(1.10.0)足した行を消して消した行を元の場所へ戻します。applyRows 1 回(履歴 1 つ)。
  const revertWith = (
    targets: readonly RevertTarget[],
    addedKeys: readonly GridRowKey[],
    removedKeys: readonly GridRowKey[],
  ) => {
    flushDiff();
    const view = current();
    if (
      !isEnabled() ||
      args === null ||
      !args.applyRows ||
      (targets.length === 0 && addedKeys.length === 0 && removedKeys.length === 0)
    ) {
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
    // 追加(1.10.0): 消す足した行と、戻す消した行(戻す場所はすぐ前にあった行の後ろ)。
    const addedSet = new Set(addedKeys.filter((key) => view.rowChanges.added.has(key)));
    const restores = removedKeys.flatMap((key) => {
      const record = view.rowChanges.removed.get(key);
      return record === undefined ? [] : [{ key, record }];
    });
    if (columnsByRow.size === 0 && addedSet.size === 0 && restores.length === 0) {
      return;
    }
    const savedRecords = view.records;
    // 行ごとに書き戻す列(未保存の列のうち対象のもの)。
    const revertColumnsOf = (row: T, saved: UnsavedCells, only: Set<string> | null): string[] =>
      resolveUnsavedColumnKeys(row, saved, trackedColumns).filter(
        (columnKey) => trackedColumns.has(columnKey) && (only === null || only.has(columnKey)),
      );
    // 足した行を消し、消した行を差し込みます(どちらも無ければ null)。
    const applyRowOps = (base: T[]): T[] | null => {
      if (addedSet.size === 0 && restores.length === 0) {
        return null;
      }
      const kept = addedSet.size === 0 ? base : base.filter((row, index) => !addedSet.has(rowKeyGetter(row, index)));
      const presentKeys = new Set<GridRowKey>();
      kept.forEach((row, index) => presentKeys.add(rowKeyGetter(row, index)));
      const inserts = restores
        .filter(({ key }) => !presentKeys.has(key))
        .map(({ key, record }) => ({ key, row: record.row, anchor: resolveRestoreAnchor(record.afterKey, presentKeys), fallbackIndex: record.index }));
      if (inserts.length === 0) {
        return kept.length === base.length ? null : kept;
      }
      return insertRowsAfterAnchors(kept, inserts, rowKeyGetter);
    };
    // 戻す行の前の行: すぐ前にあった行が今は無く、それも消した行なら、その行の前の行をたどります(戻す行どうしはそのまま)。
    const restoringKeys = new Set(restores.map(({ key }) => key));
    const resolveRestoreAnchor = (afterKey: GridRowKey | null, presentKeys: ReadonlySet<GridRowKey>): GridRowKey | null => {
      let anchor = afterKey;
      const seen = new Set<GridRowKey>();
      while (anchor !== null && !presentKeys.has(anchor) && !restoringKeys.has(anchor) && !seen.has(anchor)) {
        seen.add(anchor);
        const previous = view.rowChanges.removed.get(anchor);
        if (previous === undefined) {
          // たどれない(外から消えた行の後ろだった)ときは、位置で置きます(insertRowsAfterAnchors の fallbackIndex)。
          return anchor;
        }
        anchor = previous.afterKey;
      }
      return anchor;
    };
    const build = (prev: T[], dryRun: boolean): T[] | null => {
      if (dryRun && (addedSet.size > 0 || restores.length > 0) && applyRowOps(prev) !== null) {
        return prev;
      }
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
      return applyRowOps(next ?? prev) ?? next;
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
  //   追加(1.10.0 / trackChanges={{ rows: true }}): 足した行は、届いた行にあれば保存できた(今の値が違う列はセルの控えにして
  //   今の値を重ねる)、無ければまだ保存していない行として今の行を残します(すぐ前にあった行の後ろへ)。消した行は、届いた行に
  //   無ければ保存できた(控えを捨てる)、あればまだ消したまま(届いた行から外し、控えの値を届いた値にする)。
  const absorbSavedRows = (currentRows: readonly T[], savedRows: T[]): T[] => {
    // 追加(1.13.0): baseline と比べているときは届いた行をそのまま使います(baseline が正。開発時に警告)。
    if (isBaselineMode()) {
      warnBaselineSave(warnedBaselineSaves, 'applyRows(next, { asSaved: true })');
      return savedRows;
    }
    const view = current();
    if (!isEnabled() || args === null || (view.records.size === 0 && isRowChangeRecordsEmpty(view.rowChanges))) {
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
      // 変更(1.10.0 の実アプリの点検 E1-01): 今の行と同じもの(返った行を今の行に重ねたときの、返っていない行)はサーバーの
      //   値ではないので、控えはそのまま(待つ間に直したセルが保存済みになって消えていた。1.8.0 から)。
      if (row === undefined || row === savedRow) {
        continue;
      }
      const merged = createCellWriteDraft(savedRow);
      const saved = new Map(record.saved);
      for (const [columnKey, savedValue] of record.saved) {
        const column = trackedColumns.get(columnKey);
        const value = column ? getCellValue(row, column) : undefined;
        if (
          !column ||
          isSameCellValue(column, row, value, savedValue) ||
          isSameCellValue(column, row, value, getCellValue(savedRow, column))
        ) {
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
    let nextRowChanges = view.rowChanges;
    if (!isRowChangeRecordsEmpty(view.rowChanges)) {
      nextRowChanges = cloneRowChangeRecords(view.rowChanges);
      const savedIndex = new Map<GridRowKey, number>();
      savedRows.forEach((row, index) => {
        const key = rowKeyGetter(row, index);
        if (!savedIndex.has(key)) {
          savedIndex.set(key, index);
        }
      });
      const inserts: { key: GridRowKey; row: T; anchor: GridRowKey | null; fallbackIndex: number }[] = [];
      for (const [key, record] of view.rowChanges.added) {
        const currentIndex = locate(key, record.index);
        const row = currentIndex === undefined ? undefined : currentRows[currentIndex];
        if (currentIndex === undefined || row === undefined) {
          nextRowChanges.added.delete(key);
          continue;
        }
        const at = savedIndex.get(key);
        if (at === undefined) {
          const before = currentIndex > 0 ? currentRows[currentIndex - 1] : undefined;
          inserts.push({
            key,
            row,
            anchor: before === undefined ? null : rowKeyGetter(before, currentIndex - 1),
            fallbackIndex: currentIndex,
          });
          continue;
        }
        // 変更(E1-01): 今の行と同じもの(重ねて渡した、まだ返っていない行)は足した行のまま。
        if (savedRows[at] === row) {
          continue;
        }
        nextRowChanges.added.delete(key);
        const savedRow = (result ?? savedRows)[at] as T;
        const merged = createCellWriteDraft(savedRow);
        const saved = new Map<string, unknown>();
        for (const [columnKey, column] of trackedColumns) {
          const value = getCellValue(row, column);
          const savedValue = getCellValue(savedRow, column);
          if (!isSameCellValue(column, row, value, savedValue)) {
            saved.set(columnKey, savedValue);
            writeCellValue(merged, column, value);
          }
        }
        if (saved.size > 0) {
          nextRecords.set(key, { saved, index: at, present: true });
        }
        if (merged.row !== savedRow) {
          result ??= savedRows.slice();
          result[at] = merged.row;
        }
      }
      const stillRemoved = new Set<GridRowKey>();
      // 変更(E1-01): 渡した行が今の行を含む(返った行を今の行に重ねた)ときは、渡した行に無い消した行はサーバーで消えたとは
      //   限らないので消したまま(全部の行をサーバーから取り直したときは、今の行と同じものは含まない)。
      const mergedIntoCurrent =
        view.rowChanges.removed.size > 0 &&
        savedRows.some((row, index) => {
          const at = locate(rowKeyGetter(row, index), index);
          return at !== undefined && currentRows[at] === row;
        });
      for (const [key, record] of view.rowChanges.removed) {
        const at = savedIndex.get(key);
        if (at === undefined) {
          if (!mergedIntoCurrent) {
            nextRowChanges.removed.delete(key);
          }
          continue;
        }
        nextRowChanges.removed.set(key, { ...record, row: savedRows[at] as T });
        stillRemoved.add(key);
      }
      if (stillRemoved.size > 0 || inserts.length > 0) {
        let base: T[] = result ?? savedRows;
        if (stillRemoved.size > 0) {
          base = base.filter((row, index) => !stillRemoved.has(rowKeyGetter(row, index)));
        }
        result = inserts.length > 0 ? insertRowsAfterAnchors(base, inserts, rowKeyGetter) : base;
      }
    }
    // 待ちの控え(まだ描かれていないグリッドの変更)は current の行に入っているので、ここで採って一緒に書き換えます。
    records = nextRecords;
    rowChanges = nextRowChanges;
    pending = null;
    clearSettleTimer();
    publish(true);
    return result ?? savedRows;
  };

  const revertChanges = (rowKeys?: readonly GridRowKey[]) => {
    flushDiff();
    const view = current();
    const keys = rowKeys ?? [...view.records.keys()];
    const trackRows = isTrackingRows();
    // 追加(1.10.0): 足した行は消し、消した行は元の場所へ戻します(行を追っているときだけ)。
    const addedKeys = !trackRows ? [] : rowKeys ? rowKeys.filter((key) => view.rowChanges.added.has(key)) : [...view.rowChanges.added.keys()];
    const removedKeys = !trackRows
      ? []
      : rowKeys
        ? rowKeys.filter((key) => view.rowChanges.removed.has(key))
        : [...view.rowChanges.removed.keys()];
    revertWith(
      keys.filter((rowKey) => view.records.has(rowKey)).map((rowKey) => ({ rowKey })),
      addedKeys,
      removedKeys,
    );
  };

  return {
    update,
    noteGridRowsChange,
    getUnsavedCells,
    getUnsavedRowKeys,
    isAddedRow,
    getSummary,
    getSavedValue,
    getChanges,
    markChangesSaved,
    revertChanges,
    revert,
    absorbSavedRows,
    notifyChanges,
    getTrackedColumns: () => trackedColumns,
    getDiff: () =>
      isBaselineMode() && differ !== null
        ? // 変更(1.13.0 のレビュー DB-3): 索引は結果を出したときのもの(baseline を差し替えた直後の古い結果と合わせる)。
          { result: differ.current(), baselineIndex: differ.current()?.baselineIndex ?? null, running: differ.isRunning() }
        : null,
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
      differ?.dispose();
      if (!sameCounts(lastNotified, ZERO_SNAPSHOT_COUNTS)) {
        lastNotified = { ...ZERO_SNAPSHOT_COUNTS };
        lastNotifyCallback?.(toSummary(ZERO_SNAPSHOT_COUNTS, lastNotifiedTrackRows));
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