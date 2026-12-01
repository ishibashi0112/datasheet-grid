// 追加(1.8.0 / 変更の追跡): グリッドの上で変えたセルの「保存済みの値」を行のキーで控え、今の値と比べて未保存の印と
//   一覧を作る純関数です(状態は controllers/changeTracker が持つ)。
//   - 控えは「グリッドが変えた列の、最初に変わる前の値」だけ(行のキー → 列のキー → 保存済みの値)。変わっていない行と列は
//     控えないので、手間と記憶は変えたセルの数に比例します(rows は不変の配列で、変わらない行は同じオブジェクト)。
//   - 印は「控えのある列で、今の値が保存済みの値と Object.is で違う」セル。元の値へ打ち直す / 元に戻すと消えます。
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
    if (column && !Object.is(getCellValue(row, column), savedValue)) {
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
  saved !== undefined && saved.has(column.key) && !Object.is(getCellValue(row, column), saved.get(column.key));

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
    if (column && !Object.is(getCellValue(row, column), savedValue)) {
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
      if (!column || Object.is(getCellValue(row, column), savedValue)) {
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
  rowModel: RowModel<T>;
  orderedColumns: readonly GridColumn<T>[];
  getUnsavedCells: (rowKey: GridRowKey) => UnsavedCells | undefined;
  trackedColumns: ReadonlyMap<string, GridColumn<T>>;
  revert: (targets: readonly RevertTargetInput[]) => void;
  texts: { revertCellChanges: string; revertRowChanges: string; revertSelectionChanges: string };
};

const REVERT_ID = { cell: 'ssg-revert-cell', row: 'ssg-revert-row', selection: 'ssg-revert-selection' } as const;

// 選択範囲の中の未保存のセル(行の順。対象のほかに無ければ空)。
const collectSelectionUnsaved = <T,>(input: RevertMenuInput<T>): RevertTargetInput[] => {
  const { selection, rowModel, orderedColumns, getUnsavedCells, trackedColumns } = input;
  if (!selection) {
    return [];
  }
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
  const cellUnsaved = cellKey !== undefined && rowUnsaved.includes(cellKey);
  if (cellUnsaved) {
    items.push({
      id: REVERT_ID.cell,
      label: texts.revertCellChanges,
      onSelect: () => revert([{ rowKey: target.rowKey, columnKey: cellKey }]),
    });
  }
  const rowItem = rowUnsaved.length > (cellUnsaved ? 1 : 0);
  if (rowItem) {
    items.push({ id: REVERT_ID.row, label: texts.revertRowChanges, onSelect: () => revert([{ rowKey: target.rowKey }]) });
  }
  if (input.isTargetSelected) {
    const inSelection = collectSelectionUnsaved(input);
    const beyondTarget = inSelection.some(
      (entry) => entry.rowKey !== target.rowKey || (cellKey !== undefined && entry.columnKey !== cellKey),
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
export const describeUnsavedCell = <T,>(column: GridColumn<T>, row: T, savedValue: unknown, texts: ChangeTrackingTexts): string => {
  let text: string;
  if (column.valueFormatter) {
    text = column.valueFormatter({ value: savedValue, row, column });
  } else if (column.editor?.type === 'checkbox') {
    text = isCheckboxChecked(savedValue, column.editor) ? texts.unsavedChecked : texts.unsavedUnchecked;
  } else {
    text = String(savedValue ?? '');
  }
  return formatLocaleText(texts.unsavedCell, { value: text.trim() === '' ? texts.unsavedEmptyValue : text });
};

// 下部バーの件数の文字(未保存が無ければ null = 出さない)。
export const formatUnsavedSummary = (
  summary: { rowCount: number; cellCount: number } | null | undefined,
  texts: ChangeTrackingTexts,
): string | null =>
  summary && summary.cellCount > 0
    ? formatLocaleText(texts.unsavedChanges, { rows: summary.rowCount, cells: summary.cellCount })
    : null;