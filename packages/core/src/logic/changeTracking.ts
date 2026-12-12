// 追加(1.8.0 / 変更の追跡): グリッドの上で変えたセルの「保存済みの値」を行のキーで控え、今の値と比べて未保存の印と
//   一覧を作る純関数です(状態は controllers/changeTracker が持つ)。
//   - 控えは「グリッドが変えた列の、最初に変わる前の値」だけ(行のキー → 列のキー → 保存済みの値)。変わっていない行と列は
//     控えないので、手間と記憶は変えたセルの数に比例します(rows は不変の配列で、変わらない行は同じオブジェクト)。
//   - 印は「控えのある列で、今の値が保存済みの値と Object.is で違う」セル(1.11.0 から複数選択の列は中身で比べる =
//     logic/multiSelect の isSameCellValue)。元の値へ打ち直す / 元に戻すと消えます。
//   - 比べる値は getCellValue(getValue があればその値)。getValue だけで setValue の無い列(計算列)は比べない
//     (ほかの項目から決まる値なので、利用者が変えたセルではない)。
//   - 外からの更新(rows の差し替え / applyRows の undoable: false)は控えを作らない。利用者が変えていない列は控えが無いので
//     保存済みの値も外の値と一緒に動き、変えた列は保存済みの値が残る(引き継ぎの仕様の「おすすめ」)。
import type {
  GridColumn,
  GridContextMenuItem,
  GridContextMenuTarget,
  GridRowKey,
  GridSelection,
  RowModel,
} from '../model/gridTypes.unbound';
import { createCellWriteDraft, getCellValue, writeCellValue } from '../utils/permissions';
import { isCheckboxChecked } from './checkboxEditor';
import { formatLocaleText, type FeatureLocaleText } from './localeText';
import type { DEFAULT_CHANGE_TRACKING_LOCALE_TEXT } from './localeTextFeatures';
import { resolveColumnEditor } from './columnEditor';
import { formatEditorValueText } from './cellText';
import { isSameCellValue } from './multiSelect';

// 1 行の控え(列のキー → 保存済みの値)。描画が参照の比較で変化を知れるよう、変えるときは作り直します。
export type UnsavedCells = ReadonlyMap<string, unknown>;

export type UnsavedRowRecord = {
  saved: UnsavedCells;
  // 最後に見た rows の中の位置(次に探すときの手がかり。違えばキーで引き直す)。
  index: number;
  // 行が今の rows にあるか(グリッドの変更で消えた行は、元に戻すで戻るまで控えを残し、数えない)。
  present: boolean;
};

export type UnsavedRecords = Map<GridRowKey, UnsavedRowRecord>;

// 比べる列か(計算列 = getValue だけの列は比べない)。
export const isTrackedColumn = <T,>(column: GridColumn<T>): boolean =>
  !(column.getValue && !column.setValue);

export const resolveTrackedColumns = <T,>(columns: readonly GridColumn<T>[]): Map<string, GridColumn<T>> => {
  const tracked = new Map<string, GridColumn<T>>();
  for (const column of columns) {
    if (isTrackedColumn(column) && !tracked.has(column.key)) {
      tracked.set(column.key, column);
    }
  }
  return tracked;
};

type RowKeyGetter<T> = (row: T, index: number) => GridRowKey;

// rows の行のキー → 位置(必要になったときだけ作る)。
const createKeyIndex = <T,>(rows: readonly T[], rowKeyGetter: RowKeyGetter<T>) => {
  let index: Map<GridRowKey, number> | null = null;
  return (key: GridRowKey): number | undefined => {
    if (index === null) {
      index = new Map();
      for (let i = 0; i < rows.length; i += 1) {
        const row = rows[i];
        if (row !== undefined && !index.has(rowKeyGetter(row, i))) {
          index.set(rowKeyGetter(row, i), i);
        }
      }
    }
    return index.get(key);
  };
};

// 控えの手がかり(位置)で行を探し、違えばキーで引き直します。
export const createRowLocator = <T,>(rows: readonly T[], rowKeyGetter: RowKeyGetter<T>) => {
  const lookup = createKeyIndex(rows, rowKeyGetter);
  return (key: GridRowKey, hint: number): number | undefined => {
    const hinted = rows[hint];
    if (hinted !== undefined && rowKeyGetter(hinted, hint) === key) {
      return hint;
    }
    return lookup(key);
  };
};

// グリッドの変更(編集・貼り付け・フィル・Delete・チェックボックス・元に戻す / やり直す・applyRows)で、変わったセルの
//   保存済みの値を控えに足します(すでに控えのある列はそのまま = 最初に変わる前の値)。変えた控えの数を返します。
//   行は参照で比べ、同じ参照の行は飛ばします。位置で対応しない行(並べ替え・行ドラッグ)はキーで前の行を引きます。
export const recordGridRowsChange = <T,>(
  records: UnsavedRecords,
  prev: readonly T[],
  next: readonly T[],
  rowKeyGetter: RowKeyGetter<T>,
  trackedColumns: ReadonlyMap<string, GridColumn<T>>,
  // 追加(1.10.0 / trackChanges={{ rows: true }}): 控えない行のキー(グリッドが足した行。行ごと「追加」に数えるので、
  //   セルの未保存には数えない)。
  skipKeys?: ReadonlyMap<GridRowKey, unknown> | undefined,
): number => {
  if (prev === next || trackedColumns.size === 0) {
    return 0;
  }
  const prevLookup = createKeyIndex(prev, rowKeyGetter);
  // 前の rows にあった行の集まり(位置で対応しない行が出たときだけ作る)。並べ替え・行ドラッグで位置だけが動いた行を、キーを
  //   引かずに飛ばします。
  //   変更(1.8.0 の別視点のレビュー CT-R6): 先に同じ位置の行のキーを見ます(1 セルの編集で 100 万行の集まりを作っていた)。
  let prevSet: Set<T> | null = null;
  // 比べる列(キーと値の読み方)。変わった行ごとに全部の列を比べるので、Map をたどらず配列で回し、値が違う列だけ控えを見ます
  //   (1.8.0 の別視点のレビュー CT-R7。200 列 × 20 万行の 1 列の埋めで数秒かかっていた)。
  const columnKeys: string[] = [];
  const getters: (((row: T) => unknown) | undefined)[] = [];
  for (const [columnKey, column] of trackedColumns) {
    columnKeys.push(columnKey);
    getters.push(column.getValue);
  }
  const columnCount = columnKeys.length;
  let changed = 0;
  for (let i = 0; i < next.length; i += 1) {
    const nextRow = next[i];
    if (nextRow === undefined || nextRow === prev[i]) {
      continue;
    }
    const key = rowKeyGetter(nextRow, i);
    if (skipKeys?.has(key)) {
      continue;
    }
    const positional = prev[i];
    let prevRow: T | undefined;
    if (positional !== undefined && rowKeyGetter(positional, i) === key) {
      prevRow = positional;
    } else {
      prevSet ??= new Set(prev);
      if (prevSet.has(nextRow)) {
        continue;
      }
      const found = prevLookup(key);
      prevRow = found === undefined ? undefined : prev[found];
    }
    // 前に無い行(足した行)は追わない。
    if (prevRow === undefined) {
      continue;
    }
    const recorded = records.get(key)?.saved;
    let saved: Map<string, unknown> | null = null;
    for (let c = 0; c < columnCount; c += 1) {
      const columnKey = columnKeys[c];
      const getValue = getters[c];
      const before = getValue ? getValue(prevRow) : (prevRow as Record<string, unknown>)[columnKey];
      const after = getValue ? getValue(nextRow) : (nextRow as Record<string, unknown>)[columnKey];
      if (Object.is(before, after) || recorded?.has(columnKey)) {
        continue;
      }
      saved ??= new Map(recorded);
      saved.set(columnKey, before);
    }
    if (saved !== null) {
      records.set(key, { saved, index: i, present: true });
      changed += 1;
    }
  }
  return changed;
};

// 比べる列の並び(列のキー → columns の中の順。比べる列の表ごとに 1 回だけ作る)。
const trackedColumnOrders = new WeakMap<ReadonlyMap<string, unknown>, Map<string, number>>();
const trackedColumnOrder = (trackedColumns: ReadonlyMap<string, unknown>): Map<string, number> => {
  let order = trackedColumnOrders.get(trackedColumns);
  if (!order) {
    order = new Map();
    for (const columnKey of trackedColumns.keys()) {
      order.set(columnKey, order.size);
    }
    trackedColumnOrders.set(trackedColumns, order);
  }
  return order;
};

// 今の値と保存済みの値が違う列のキー(columns の順。控えは変えた順なので、2 つ以上なら並べ直す)。
export const resolveUnsavedColumnKeys = <T,>(
  row: T,
  saved: UnsavedCells,
  trackedColumns: ReadonlyMap<string, GridColumn<T>>,
): string[] => {
  const keys: string[] = [];
  for (const [columnKey, savedValue] of saved) {
    const column = trackedColumns.get(columnKey);
    if (column && !isSameCellValue(column, row, getCellValue(row, column), savedValue)) {
      keys.push(columnKey);
    }
  }
  if (keys.length > 1) {
    const order = trackedColumnOrder(trackedColumns);
    keys.sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
  }
  return keys;
};

// そのセルが未保存か(描画用。控えがあり、今の値が保存済みの値と違う)。
export const isUnsavedCell = <T,>(row: T, column: GridColumn<T>, saved: UnsavedCells | undefined): boolean =>
  saved !== undefined &&
  saved.has(column.key) &&
  !isSameCellValue(column, row, getCellValue(row, column), saved.get(column.key));

// その行に未保存のセルがあるか(行番号の点)。
export const hasUnsavedCells = <T,>(
  row: T,
  saved: UnsavedCells | undefined,
  columnsByKey: ReadonlyMap<string, GridColumn<T>>,
): boolean => {
  if (saved === undefined) {
    return false;
  }
  for (const [columnKey, savedValue] of saved) {
    const column = columnsByKey.get(columnKey);
    if (column && !isSameCellValue(column, row, getCellValue(row, column), savedValue)) {
      return true;
    }
  }
  return false;
};

// 描いた rows に控えを合わせます: 今の値が保存済みの値へ戻った列と、比べなくなった列を外し、空の行と(外からの差し替えで)
//   消えた行の控えを捨てます。グリッドの変更で消えた行は present: false で残します(元に戻すで戻ると印も戻る)。
//   控えを変えたら true。
export const reconcileUnsavedRecords = <T,>(
  records: UnsavedRecords,
  rows: readonly T[],
  rowKeyGetter: RowKeyGetter<T>,
  trackedColumns: ReadonlyMap<string, GridColumn<T>>,
  keepDetached: boolean,
): boolean => {
  if (records.size === 0) {
    return false;
  }
  const locate = createRowLocator(rows, rowKeyGetter);
  let changed = false;
  for (const [key, record] of records) {
    const index = locate(key, record.index);
    const row = index === undefined ? undefined : rows[index];
    if (index === undefined || row === undefined) {
      if (!keepDetached) {
        records.delete(key);
        changed = true;
      } else if (record.present) {
        records.set(key, { ...record, present: false });
        changed = true;
      }
      continue;
    }
    // 変更(1.8.0 の別視点のレビュー): グリッドの変更で消えた行と同じキーの行が外から届いたら、別の行として控えを捨てます
    //   (前の控えが生き返って、外の値に未保存の印が付いていた)。
    if (!record.present && !keepDetached) {
      records.delete(key);
      changed = true;
      continue;
    }
    let saved: Map<string, unknown> | null = null;
    for (const [columnKey, savedValue] of record.saved) {
      const column = trackedColumns.get(columnKey);
      if (!column || isSameCellValue(column, row, getCellValue(row, column), savedValue)) {
        saved ??= new Map(record.saved);
        saved.delete(columnKey);
      }
    }
    if (saved !== null && saved.size === 0) {
      records.delete(key);
      changed = true;
    } else if (saved !== null || index !== record.index || !record.present) {
      records.set(key, { saved: saved ?? record.saved, index, present: true });
      changed = changed || saved !== null || !record.present;
    }
  }
  return changed;
};

export const countUnsaved = (records: UnsavedRecords): { rowCount: number; cellCount: number } => {
  let rowCount = 0;
  let cellCount = 0;
  for (const record of records.values()) {
    if (record.present && record.saved.size > 0) {
      rowCount += 1;
      cellCount += record.saved.size;
    }
  }
  return { rowCount, cellCount };
};

// ── 追加(1.10.0 / trackChanges={{ rows: true }}): 行の追加と削除の控え ──
//   追うのはグリッドが出した変更(入力行・はみ出した貼り付け・ハンドルの applyRows・元に戻す / やり直す)で足した行と消した行
//   だけです(外からの rows の差し替えで増えた行と減った行は数えない = 非同期に読み込んだ行が全部「追加」にならない)。
//   - 足した行は added に 1 回だけ入り、セルの未保存には数えません(recordGridRowsChange の skipKeys)。
//   - 消した行は removed に、消す前の保存済みの値の行で入ります(未保存のセルは保存済みの値に戻す)。セルの控えは
//     present: false で残ります(元に戻すで戻ると印も戻る)。
//   - 足した行を消した = 何も無かった(added から外す)。消した行が戻った(元に戻す)= removed から外す。
export type AddedRowRecord = {
  // 最後に見た rows の中の位置(並べる手がかり)。
  index: number;
};

export type RemovedRowRecord<T> = {
  // 消す前の保存済みの値の行。
  row: T;
  // 消したときの rows の中の位置と、すぐ前にあった行のキー(元に戻すときの場所。null = 先頭)。
  index: number;
  afterKey: GridRowKey | null;
};

export type RowChangeRecords<T> = {
  added: Map<GridRowKey, AddedRowRecord>;
  removed: Map<GridRowKey, RemovedRowRecord<T>>;
};

export const createRowChangeRecords = <T,>(): RowChangeRecords<T> => ({ added: new Map(), removed: new Map() });

export const cloneRowChangeRecords = <T,>(records: RowChangeRecords<T>): RowChangeRecords<T> => ({
  added: new Map(records.added),
  removed: new Map(records.removed),
});

export const isRowChangeRecordsEmpty = <T,>(records: RowChangeRecords<T>): boolean =>
  records.added.size === 0 && records.removed.size === 0;

// 行の保存済みの値(セルの控えがあれば、未保存の列だけ保存済みの値に戻した行。無ければ行そのもの)。
const resolveSavedRow = <T,>(
  row: T,
  saved: UnsavedCells | undefined,
  trackedColumns: ReadonlyMap<string, GridColumn<T>>,
): T => {
  if (saved === undefined || saved.size === 0) {
    return row;
  }
  const columnKeys = resolveUnsavedColumnKeys(row, saved, trackedColumns);
  return columnKeys.length === 0 ? row : buildOriginalRow(row, saved, columnKeys, trackedColumns);
};

// グリッドの変更で足した行と消した行を控えます。変えたら true。
//   位置ごとに同じキーの行が並ぶ先頭と末尾を飛ばし、間の行だけキーで比べます(セルの書き換え・入力行の 1 行の追加・
//   続いた行の削除は、行の数に比例する参照の比較だけで済む)。
export const recordGridRowsAddRemove = <T,>(
  rowChanges: RowChangeRecords<T>,
  cellRecords: UnsavedRecords,
  prev: readonly T[],
  next: readonly T[],
  rowKeyGetter: RowKeyGetter<T>,
  trackedColumns: ReadonlyMap<string, GridColumn<T>>,
): boolean => {
  if (prev === next) {
    return false;
  }
  const sameAt = (prevIndex: number, nextIndex: number): boolean => {
    const a = prev[prevIndex];
    const b = next[nextIndex];
    if (a === undefined || b === undefined) {
      return false;
    }
    return a === b || rowKeyGetter(a, prevIndex) === rowKeyGetter(b, nextIndex);
  };
  const shorter = Math.min(prev.length, next.length);
  let head = 0;
  while (head < shorter && sameAt(head, head)) {
    head += 1;
  }
  if (head === prev.length && head === next.length) {
    return false;
  }
  let tail = 0;
  while (tail < shorter - head && sameAt(prev.length - 1 - tail, next.length - 1 - tail)) {
    tail += 1;
  }
  const prevEnd = prev.length - tail;
  const nextEnd = next.length - tail;
  const prevKeys = new Map<GridRowKey, number>();
  for (let i = head; i < prevEnd; i += 1) {
    const row = prev[i];
    if (row !== undefined) {
      const key = rowKeyGetter(row, i);
      if (!prevKeys.has(key)) {
        prevKeys.set(key, i);
      }
    }
  }
  const nextKeys = new Set<GridRowKey>();
  for (let i = head; i < nextEnd; i += 1) {
    const row = next[i];
    if (row !== undefined) {
      nextKeys.add(rowKeyGetter(row, i));
    }
  }
  let changed = false;
  // 消した行(前の並びの順)。
  for (const [key, index] of prevKeys) {
    if (nextKeys.has(key)) {
      continue;
    }
    changed = true;
    if (rowChanges.added.delete(key) || rowChanges.removed.has(key)) {
      continue;
    }
    const row = prev[index] as T;
    const before = index > 0 ? prev[index - 1] : undefined;
    rowChanges.removed.set(key, {
      row: resolveSavedRow(row, cellRecords.get(key)?.saved, trackedColumns),
      index,
      afterKey: before === undefined ? null : rowKeyGetter(before, index - 1),
    });
  }
  // 足した行(次の並びの順)。
  for (let i = head; i < nextEnd; i += 1) {
    const row = next[i];
    if (row === undefined) {
      continue;
    }
    const key = rowKeyGetter(row, i);
    if (prevKeys.has(key)) {
      continue;
    }
    changed = true;
    if (rowChanges.removed.delete(key)) {
      continue;
    }
    rowChanges.added.set(key, { index: i });
    // 変更(1.10.0 の別視点のレビュー RA-4): 行ごと「追加」に数える行は、セルの控えを残しません(保存した後に消した行を元に
    //   戻すと、前のセルの控えが残って「セルの変更」にも数えていた)。
    cellRecords.delete(key);
  }
  return changed;
};

// 描いた rows に行の控えを合わせます: 今の rows に無くなった足した行(外からの差し替えで消えた)を外し、今の rows に
//   戻ってきた消した行(外からの差し替えで届いた)を外します。足した行の位置の手がかりも直します。変えたら true。
export const reconcileRowChangeRecords = <T,>(
  rowChanges: RowChangeRecords<T>,
  rows: readonly T[],
  rowKeyGetter: RowKeyGetter<T>,
): boolean => {
  if (isRowChangeRecordsEmpty(rowChanges)) {
    return false;
  }
  const locate = createRowLocator(rows, rowKeyGetter);
  const lookup = createKeyIndex(rows, rowKeyGetter);
  let changed = false;
  for (const [key, record] of rowChanges.added) {
    const index = locate(key, record.index);
    if (index === undefined) {
      rowChanges.added.delete(key);
      changed = true;
    } else if (index !== record.index) {
      rowChanges.added.set(key, { index });
    }
  }
  for (const key of rowChanges.removed.keys()) {
    if (lookup(key) !== undefined) {
      rowChanges.removed.delete(key);
      changed = true;
    }
  }
  return changed;
};

// 行を差し込む: inserts の各行を、anchor のキーの行のすぐ後ろ(null = 先頭)へ置きます。anchor が差し込む別の行なら、その行の
//   後ろへ続けて置きます(同じ anchor の行は inserts の順)。anchor の行が無ければ fallbackIndex の位置へ。
export const insertRowsAfterAnchors = <T,>(
  base: readonly T[],
  inserts: readonly { key: GridRowKey; row: T; anchor: GridRowKey | null; fallbackIndex: number }[],
  rowKeyGetter: RowKeyGetter<T>,
): T[] => {
  if (inserts.length === 0) {
    return base.slice();
  }
  const baseKeys = new Set<GridRowKey>();
  base.forEach((row, index) => {
    if (row !== undefined) {
      baseKeys.add(rowKeyGetter(row, index));
    }
  });
  const insertKeys = new Set(inserts.map((item) => item.key));
  // anchor → 後ろへ置く行。anchor が見つからない行は位置で(base の fallbackIndex 番目の行の前 = その前の行の後ろ)。
  const after = new Map<GridRowKey | null, (typeof inserts)[number][]>();
  const atIndex = new Map<number, (typeof inserts)[number][]>();
  for (const item of inserts) {
    if (item.anchor === null || baseKeys.has(item.anchor) || (insertKeys.has(item.anchor) && item.anchor !== item.key)) {
      const list = after.get(item.anchor) ?? [];
      list.push(item);
      after.set(item.anchor, list);
    } else {
      const index = Math.max(0, Math.min(item.fallbackIndex, base.length));
      const list = atIndex.get(index) ?? [];
      list.push(item);
      atIndex.set(index, list);
    }
  }
  const out: T[] = [];
  const placed = new Set<GridRowKey>();
  // 続けて置く行は深さ優先(差し込む行の後ろへ、その行を anchor にする行を先に)。消した行が長く続いても再帰しない。
  const emitAfter = (anchor: GridRowKey | null) => {
    const stack: (typeof inserts)[number][] = [];
    const pushFollowers = (key: GridRowKey | null) => {
      const list = after.get(key);
      if (!list) {
        return;
      }
      after.delete(key);
      for (let j = list.length - 1; j >= 0; j -= 1) {
        stack.push(list[j] as (typeof inserts)[number]);
      }
    };
    pushFollowers(anchor);
    while (stack.length > 0) {
      const item = stack.pop() as (typeof inserts)[number];
      if (placed.has(item.key)) {
        continue;
      }
      placed.add(item.key);
      out.push(item.row);
      pushFollowers(item.key);
    }
  };
  const emitAt = (index: number) => {
    for (const item of atIndex.get(index) ?? []) {
      if (!placed.has(item.key)) {
        placed.add(item.key);
        out.push(item.row);
        emitAfter(item.key);
      }
    }
  };
  emitAfter(null);
  for (let i = 0; i < base.length; i += 1) {
    emitAt(i);
    const row = base[i] as T;
    out.push(row);
    emitAfter(rowKeyGetter(row, i));
  }
  emitAt(base.length);
  // 輪になった anchor(互いの後ろを指す)などで置けなかった行は末尾へ。
  for (const item of inserts) {
    if (!placed.has(item.key)) {
      placed.add(item.key);
      out.push(item.row);
    }
  }
  return out;
};

// 行の保存済みの値(今の行へ、未保存の列だけ保存済みの値を書いたもの。列の setValue を通す)。
export const buildOriginalRow = <T,>(
  row: T,
  saved: UnsavedCells,
  columnKeys: readonly string[],
  trackedColumns: ReadonlyMap<string, GridColumn<T>>,
): T => {
  // 変更(1.8.0 の実アプリでの点検 C6-01): 行を写すのは 1 回だけ(列ごとに写すと幅の広い行で getChanges() が 1 秒かかった)。
  const draft = createCellWriteDraft(row);
  for (const columnKey of columnKeys) {
    const column = trackedColumns.get(columnKey);
    if (column) {
      writeCellValue(draft, column, saved.get(columnKey));
    }
  }
  return draft.row;
};

// 右クリックメニューの「変更を取り消す」の項目(GridContextMenuParams の revertItems)。対象のセル / 行 / 選択範囲に未保存の
//   セルがあるときだけ足します: セル(そのセルが未保存)→ 行(ほかにも未保存のセルがある / 行番号の右クリック)→ 選択範囲
//   (対象が選択範囲の中にあり、範囲に対象のほかの未保存のセルがある)。取り消すと保存済みの値へ戻ります(元に戻すで戻せる)。
export type RevertTargetInput = { rowKey: GridRowKey; columnKey?: string | undefined };

export type RevertMenuInput<T> = {
  target: GridContextMenuTarget<T>;
  isTargetSelected: boolean;
  selection: GridSelection;
  // 追加(1.19.0 / 複数の範囲): 足した範囲。「選択範囲の変更を取り消す」はすべての範囲の和が対象(重なったセルは 1 回)。
  extraSelections?: readonly NonNullable<GridSelection>[] | undefined;
  rowModel: RowModel<T>;
  orderedColumns: readonly GridColumn<T>[];
  getUnsavedCells: (rowKey: GridRowKey) => UnsavedCells | undefined;
  trackedColumns: ReadonlyMap<string, GridColumn<T>>;
  revert: (targets: readonly RevertTargetInput[]) => void;
  texts: { revertCellChanges: string; revertRowChanges: string; revertSelectionChanges: string };
  // 追加(1.16.0 の実アプリの点検 CS1-01 / CS4-01): 描いた結合(ページの中の行の番号)。縦の結合のセルの項目は、結合のすべての行の
  //   そのセルを取り消します(左上だけを戻すと結合が分かれ、ほかの行は未保存のまま残っていた)。
  getSpan?: ((row: number, col: number) => { top: number; bottom: number; left: number; right: number } | null) | undefined;
};

const REVERT_ID = { cell: 'ssg-revert-cell', row: 'ssg-revert-row', selection: 'ssg-revert-selection' } as const;

// 選択範囲の中の未保存のセル(行の順。対象のほかに無ければ空)。
// 変更(1.19.0 / 複数の範囲): 範囲を足していれば、すべての範囲の和(足した順に範囲ごと。重なったセルは 1 回)。
const collectSelectionUnsaved = <T,>(input: RevertMenuInput<T>): RevertTargetInput[] => {
  const { selection, extraSelections } = input;
  if (!selection) {
    return [];
  }
  if (extraSelections === undefined || extraSelections.length === 0) {
    return collectRangeUnsaved(input, selection);
  }
  const seen = new Map<GridRowKey, Set<string>>();
  const targets: RevertTargetInput[] = [];
  for (const range of [...extraSelections, selection]) {
    for (const entry of collectRangeUnsaved(input, range)) {
      const columnKey = entry.columnKey ?? '';
      let keys = seen.get(entry.rowKey);
      if (keys === undefined) {
        keys = new Set();
        seen.set(entry.rowKey, keys);
      }
      if (!keys.has(columnKey)) {
        keys.add(columnKey);
        targets.push(entry);
      }
    }
  }
  return targets;
};

// 1 つの範囲の中の未保存のセル(行の順)。
const collectRangeUnsaved = <T,>(input: RevertMenuInput<T>, selection: NonNullable<GridSelection>): RevertTargetInput[] => {
  const { rowModel, orderedColumns, getUnsavedCells, trackedColumns } = input;
  const rowCount = rowModel.getRowCount();
  let startRow = 0;
  let endRow = rowCount - 1;
  let startCol = 0;
  let endCol = orderedColumns.length - 1;
  if (selection.type === 'cell') {
    startRow = Math.min(selection.range.start.row, selection.range.end.row);
    endRow = Math.max(selection.range.start.row, selection.range.end.row);
    startCol = Math.min(selection.range.start.col, selection.range.end.col);
    endCol = Math.max(selection.range.start.col, selection.range.end.col);
  } else if (selection.type === 'row') {
    startRow = Math.min(selection.startRow, selection.endRow);
    endRow = Math.max(selection.startRow, selection.endRow);
  } else {
    startCol = Math.min(selection.startCol, selection.endCol);
    endCol = Math.max(selection.startCol, selection.endCol);
  }
  const columnKeys = new Set<string>();
  for (let col = Math.max(startCol, 0); col <= endCol; col += 1) {
    const column = orderedColumns[col];
    if (column && trackedColumns.has(column.key)) {
      columnKeys.add(column.key);
    }
  }
  const targets: RevertTargetInput[] = [];
  if (columnKeys.size === 0) {
    return targets;
  }
  for (let viewRow = Math.max(startRow, 0); viewRow <= Math.min(endRow, rowCount - 1); viewRow += 1) {
    const row = rowModel.getRow(viewRow);
    if (row === undefined) {
      continue;
    }
    const rowKey = rowModel.getRowKey(viewRow);
    const saved = getUnsavedCells(rowKey);
    if (saved === undefined) {
      continue;
    }
    for (const columnKey of resolveUnsavedColumnKeys(row, saved, trackedColumns)) {
      if (columnKeys.has(columnKey)) {
        targets.push({ rowKey, columnKey });
      }
    }
  }
  return targets;
};

export const buildRevertMenuItems = <T,>(input: RevertMenuInput<T>): GridContextMenuItem[] => {
  const { target, getUnsavedCells, trackedColumns, revert, texts } = input;
  const items: GridContextMenuItem[] = [];
  const saved = getUnsavedCells(target.rowKey);
  const rowUnsaved = saved === undefined ? [] : resolveUnsavedColumnKeys(target.row, saved, trackedColumns);
  const cellKey = target.type === 'cell' ? target.column.key : undefined;
  const targetCellUnsaved = cellKey !== undefined && rowUnsaved.includes(cellKey);
  // 結合のセルの行(縦の結合ならすべての行のキー。結合でなければ対象の行だけ)。
  const cellRowKeys = new Set<GridRowKey>([target.rowKey]);
  const cellTargets: RevertTargetInput[] = targetCellUnsaved && cellKey !== undefined ? [{ rowKey: target.rowKey, columnKey: cellKey }] : [];
  if (target.type === 'cell' && cellKey !== undefined && input.getSpan) {
    const { rowModel } = input;
    const local = target.rowIndex - (rowModel.pageStart ?? 0);
    const span = input.getSpan(local, target.colIndex);
    if (span !== null && span.bottom > span.top) {
      for (let viewRow = span.top; viewRow <= span.bottom; viewRow += 1) {
        const row = rowModel.getRow(viewRow);
        if (row === undefined || viewRow === local) {
          continue;
        }
        const rowKey = rowModel.getRowKey(viewRow);
        cellRowKeys.add(rowKey);
        const unsaved = getUnsavedCells(rowKey);
        if (unsaved !== undefined && resolveUnsavedColumnKeys(row, unsaved, trackedColumns).includes(cellKey)) {
          cellTargets.push({ rowKey, columnKey: cellKey });
        }
      }
    }
  }
  const cellUnsaved = cellTargets.length > 0;
  if (cellUnsaved) {
    items.push({
      id: REVERT_ID.cell,
      label: texts.revertCellChanges,
      onSelect: () => revert(cellTargets),
    });
  }
  const rowItem = rowUnsaved.length > (targetCellUnsaved ? 1 : 0);
  if (rowItem) {
    items.push({ id: REVERT_ID.row, label: texts.revertRowChanges, onSelect: () => revert([{ rowKey: target.rowKey }]) });
  }
  if (input.isTargetSelected) {
    const inSelection = collectSelectionUnsaved(input);
    // 変更(1.16.0 の実アプリの点検): 縦の結合のセルは結合のすべての行のセルを対象と数えます(結合だけを選んだ範囲の項目を出さない)。
    const beyondTarget = inSelection.some((entry) =>
      cellKey === undefined ? entry.rowKey !== target.rowKey : entry.columnKey !== cellKey || !cellRowKeys.has(entry.rowKey),
    );
    // 変更(1.8.0 の実アプリの点検 C4-05): 範囲の未保存がその行の未保存と同じセルなら、行の項目と同じなので出しません
    //   (セルの項目と同じときに出さないのと合わせる)。
    const sameAsRow =
      rowItem && inSelection.length === rowUnsaved.length && inSelection.every((entry) => entry.rowKey === target.rowKey);
    if (beyondTarget && !sameAsRow) {
      items.push({ id: REVERT_ID.selection, label: texts.revertSelectionChanges, onSelect: () => revert(inSelection) });
    }
  }
  return items;
};

// 機能の文言(本体の既定に機能の既定を重ねたもの)。
export type ChangeTrackingTexts = FeatureLocaleText<typeof DEFAULT_CHANGE_TRACKING_LOCALE_TEXT>;

// 未保存のセルのツールチップと読み上げの説明(「未保存(変更前: 120)」)。変更前の値はセルと同じ書き方(valueFormatter、
//   チェックボックスはオン / オフ、ほかは値の文字。空は「(空)」)。
// 変更(1.13.0): 変更前の値の文字(空は ''。差分の表示の説明と「前の値も出す」でも使う)を分けました。
export const formatSavedValueText = <T,>(
  column: GridColumn<T>,
  row: T,
  savedValue: unknown,
  texts: Pick<ChangeTrackingTexts, 'unsavedChecked' | 'unsavedUnchecked' | 'multiSelectSeparator'>,
): string => {
  let text: string;
  const editor = resolveColumnEditor(column, row);
  if (column.valueFormatter) {
    text = column.valueFormatter({ value: savedValue, row, column });
  } else if (editor?.type === 'checkbox') {
    text = isCheckboxChecked(savedValue, editor) ? texts.unsavedChecked : texts.unsavedUnchecked;
  } else {
    // 変更(1.11.0): datetime は 'YYYY-MM-DD HH:mm'(logic/cellText)。複数選択は候補の名前を文言の区切りでつなぐ(1.11.0 の
    //   実アプリの点検 ED2-02。英語の表でも「、」でつないでいた)。
    text = formatEditorValueText(editor, savedValue, row, texts.multiSelectSeparator);
  }
  return text;
};

export const describeUnsavedCell = <T,>(column: GridColumn<T>, row: T, savedValue: unknown, texts: ChangeTrackingTexts): string => {
  const text = formatSavedValueText(column, row, savedValue, texts);
  return formatLocaleText(texts.unsavedCell, { value: text.trim() === '' ? texts.unsavedEmptyValue : text });
};

// 下部バーの件数の文字(未保存が無ければ null = 出さない)。
//   変更(1.10.0 / trackChanges={{ rows: true }}): 足した行と消した行の数も後ろへつなぎます(「未保存 2 行・3 セル・追加 1 行」。
//   セルが無ければ「未保存 追加 1 行」)。
export const formatUnsavedSummary = (
  summary: { rowCount: number; cellCount: number; addedCount?: number | undefined; removedCount?: number | undefined } | null | undefined,
  texts: ChangeTrackingTexts,
): string | null => {
  if (!summary) {
    return null;
  }
  const rowParts: string[] = [];
  if ((summary.addedCount ?? 0) > 0) {
    rowParts.push(formatLocaleText(texts.unsavedAddedRows, { rows: summary.addedCount ?? 0 }));
  }
  if ((summary.removedCount ?? 0) > 0) {
    rowParts.push(formatLocaleText(texts.unsavedRemovedRows, { rows: summary.removedCount ?? 0 }));
  }
  if (summary.cellCount > 0) {
    const cells = formatLocaleText(texts.unsavedChanges, { rows: summary.rowCount, cells: summary.cellCount });
    return rowParts.length === 0 ? cells : [cells, ...rowParts].join(texts.unsavedSeparator);
  }
  return rowParts.length === 0
    ? null
    : formatLocaleText(texts.unsavedRowChanges, { changes: rowParts.join(texts.unsavedSeparator) });
};