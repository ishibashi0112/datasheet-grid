// 追加(1.9.0 / ツリーデータ treeData): 平らな rows と「親の行のキー」から開閉できる階層の表を作る純ロジックです(React 非依存)。
//   行パイプライン(engine/rowPipeline)が次の 5 段を別々の memo で呼びます(開閉ではいちばん後ろだけをやり直す):
//     1. buildTreeStructure   … 木の形(行のキー・親・深さ・子の数)。rows と getParentKey と rowKeyGetter だけで決まる。
//                               前の形を渡すと、行のオブジェクトが変わった位置だけキーと親のキーを調べ、同じなら前の形の
//                               配列をそのまま使う(1 セルの編集で作り直さない)。
//     2. resolveTreeVisibility … 見せる行(絞り込みで当たった行 + そこまでの親)。絞り込みが無ければ全部。
//     3. resolveTreeAggregates … 親の集計(当たった末端の行を親へ足す。行グルーピングと同じ集計の部品)。
//     4. layoutTree           … きょうだいの並び。見せる行を「きょうだいの順に並べた順」(ソートした順 / rows の順)で渡すと、
//                               親ごとの子の列へ順に配る(子の列はその順)。きょうだいの中の位置と数もここで決まる。
//     5. flattenTree          … 開閉を当てて表示の順(ビューの番号 → 元の行の番号)へ広げる。
//   行はどれも本物の行(グループ行のような偽の行は作らない)。表示の順は元の行の番号だけで足ります。
import type {
  GridAggFunc,
  GridAggFuncName,
  GridColumn,
  GridRowKey,
  GridTreeOpenState,
  GridUiState,
} from '../model/gridTypes.unbound';
import type { RowOrder } from './filtering';
import { getCellValue } from '../utils/permissions';
import {
  finalizeBuiltinAgg,
  isBuiltinAggFuncName,
  toAggregatableNumber,
  type BuiltinAggAccumulator,
} from './aggregation';

// 木の形です。配列はどれも元の行の番号(source index)で引きます。
export type TreeStructure<T> = {
  // この形を作った rows(差分の判定に使う)。
  rows: readonly T[];
  // 行のキー(rowKeyGetter(row, index))と、getParentKey の値(null / undefined は null にそろえる)。
  keys: GridRowKey[];
  parentKeys: (GridRowKey | null)[];
  // 行のキー → 元の行の番号(同じキーが 2 つあれば最初の行)。
  keyToIndex: Map<GridRowKey, number>;
  // 親の行の番号(一番上は -1)。親のキーが rows に無い行・循環を切った行も -1。
  parent: Int32Array;
  // 深さ(一番上 = 0)。
  depth: Int32Array;
  // 子の数(絞り込みに関係なく、形の上の子)。0 より大きい行が「親」= 集計のある列のセルに集計を出し、読み取り専用にする。
  childCount: Int32Array;
  // 親のキーが rows に無かった行の数 / 循環を切った回数 / 同じキーの行の数(開発時の警告に使う)。
  missingParentCount: number;
  // 追加(1.9.0 の実アプリの点検 T4-11 / T5-08): そのうち、親のキーの型だけが行のキーと違う(文字列の '1' と数の 1)行の数。
  missingParentTypeMismatchCount: number;
  cycleCount: number;
  duplicateKeyCount: number;
};

// 見せる行です。filtering が false のときは全部の行が当たり・見せる(配列は持たない)。
export type TreeVisibility = {
  filtering: boolean;
  // 当たった行(絞り込みの結果。当たった行の下の行も含む)/ 見せる行(当たった行 + そこまでの親)。filtering のときだけ。
  matched: Uint8Array | null;
  included: Uint8Array | null;
  // 見せる行を rows の順に並べたもの(ソートの入力)。
  includedOrder: RowOrder;
  // 当たった末端の行(子の無い行)を rows の順に。合計行の集計に使う(親の集計と二重に数えない)。
  matchedLeafOrder: RowOrder;
  // 追加(1.9.0 の点検 案 A): 当たった行(当たった行の下の行を含む)を rows の順に並べたものとその数(絞り込みが無ければ全部の行)。
  //   バーの件数と、絞り込み中の見出しのチェックボックスで選ぶ行。
  matchedOrder: RowOrder;
  matchedCount: number;
};

// 親の行の集計(元の行の番号 → 列のキー → 集計値)。集計のある列が無ければ空。
export type TreeAggregates = ReadonlyMap<number, Record<string, unknown>>;

// きょうだいの並びを決めた木です。
export type TreeLayout<T> = {
  structure: TreeStructure<T>;
  visibility: TreeVisibility;
  // 一番上の行(並べた順)。
  roots: Int32Array;
  // 親ごとの見せる子の列(CSR。親 p の子は childList[childStart[p] .. childStart[p + 1]))。
  childStart: Int32Array;
  childList: Int32Array;
  // きょうだいの中の位置(1 から)と数(aria-posinset / aria-setsize)。見せない行は 0。
  posInSet: Int32Array;
  setSize: Int32Array;
  // 見せる行の数。
  includedCount: number;
};

// 開閉を当てた表示の順です。
export type TreeDisplay<T> = {
  layout: TreeLayout<T>;
  // ビューの番号 → 元の行の番号。
  order: RowOrder;
  // 元の行の番号 → ビューの番号(隠れている行は -1)。
  viewIndexOf: Int32Array;
  // 見せる子のある行が開いているか(元の行の番号で引く。子の無い行は 0)。
  open: Uint8Array;
};

// 開閉の状態を読む材料(UI 状態の treeOpen + 最初に開く深さ + 絞り込みの条件の文字列)。
export type TreeOpenInputs = {
  state: GridTreeOpenState | undefined;
  // 最初に開く深さ('all' は全部開く。数 n は深さ n 未満の行を開く = 0 なら全部閉じる)。
  defaultOpenDepth: number | 'all';
  // 絞り込みの条件の文字列(絞り込みが無ければ null)。
  filterSignature: string | null;
};

const EMPTY_AGGREGATES: TreeAggregates = new Map();

// 変更(1.9.0 の実アプリの点検 T6-04): 空の文字列も親なし(親の列を Delete で消すと '' が書かれ、無いキーの親 = 根の行になっていた
//   のは同じだが、開発時の「親が見つからない」の警告が出ていた)。
const normalizeParentKey = (value: GridRowKey | null | undefined): GridRowKey | null =>
  value === undefined || value === null || value === '' ? null : value;

// 1. 木の形を作ります。prev(前の形)があって行の数が同じなら、すべての行のキーと親のキーを前の形と比べ、
//   どれも同じなら前の形の配列をそのまま使います(rows だけ差し替えた新しいオブジェクトを返す)。
//   同じオブジェクトの行も調べます(行のオブジェクトを書き換えてから rows の配列だけ作り直す書き方 = TDA-5)。
//   変わった行があれば作り直します(行の付け替え・足した行・消した行)。rows の配列が前と同じなら調べません
//   (親の決め方 getParentKey だけを変えたときは rows の配列も作り直す。TDA-3)。
export const buildTreeStructure = <T,>(
  rows: readonly T[],
  rowKeyGetter: (row: T, index: number) => GridRowKey,
  getParentKey: (row: T) => GridRowKey | null | undefined,
  prev?: TreeStructure<T> | null,
): TreeStructure<T> => {
  const rowCount = rows.length;
  if (prev && prev.rows.length === rowCount) {
    if (prev.rows === rows) {
      return prev;
    }
    let same = true;
    for (let index = 0; index < rowCount; index += 1) {
      const row = rows[index];
      if (
        rowKeyGetter(row, index) !== prev.keys[index] ||
        normalizeParentKey(getParentKey(row)) !== prev.parentKeys[index]
      ) {
        same = false;
        break;
      }
    }
    if (same) {
      return { ...prev, rows };
    }
  }

  const keys = new Array<GridRowKey>(rowCount);
  const parentKeys = new Array<GridRowKey | null>(rowCount);
  const keyToIndex = new Map<GridRowKey, number>();
  let duplicateKeyCount = 0;
  for (let index = 0; index < rowCount; index += 1) {
    const row = rows[index];
    const key = rowKeyGetter(row, index);
    keys[index] = key;
    parentKeys[index] = normalizeParentKey(getParentKey(row));
    if (keyToIndex.has(key)) {
      duplicateKeyCount += 1;
    } else {
      keyToIndex.set(key, index);
    }
  }

  const parent = new Int32Array(rowCount);
  let missingParentCount = 0;
  let missingParentTypeMismatchCount = 0;
  for (let index = 0; index < rowCount; index += 1) {
    const parentKey = parentKeys[index];
    if (parentKey === null) {
      parent[index] = -1;
      continue;
    }
    const parentIndex = keyToIndex.get(parentKey);
    if (parentIndex === undefined) {
      parent[index] = -1;
      missingParentCount += 1;
      if (keyToIndex.has(alternateKeyType(parentKey))) {
        missingParentTypeMismatchCount += 1;
      }
      continue;
    }
    // 自分を親にした行も循環として切る(下の深さの計算で見つかる)。
    parent[index] = parentIndex;
  }

  // 深さと循環: 親をたどり、深さの決まった行か一番上に着くまで道筋を積みます。道筋の中の行に戻ってきたら循環で、その循環の中で
  //   rows のいちばん前の行を一番上にして切ります(決まった順で切る)。
  const depth = new Int32Array(rowCount);
  // 0 = まだ / 1 = 道筋の途中 / 2 = 決まった。
  const state = new Uint8Array(rowCount);
  const path: number[] = [];
  let cycleCount = 0;
  for (let start = 0; start < rowCount; start += 1) {
    if (state[start] === 2) {
      continue;
    }
    path.length = 0;
    let current = start;
    while (current >= 0 && state[current] === 0) {
      state[current] = 1;
      path.push(current);
      current = parent[current];
    }
    if (current >= 0 && state[current] === 1) {
      // 循環: path の中の current から後ろが循環の行。
      const cycleStart = path.indexOf(current);
      let cut = current;
      for (let i = cycleStart; i < path.length; i += 1) {
        if (path[i] < cut) {
          cut = path[i];
        }
      }
      parent[cut] = -1;
      cycleCount += 1;
      // 切った行から深さを付け直すため、道筋の途中の印を外してやり直します(この start をもう一度)。
      for (const index of path) {
        state[index] = 0;
      }
      start -= 1;
      continue;
    }
    // current は -1(一番上の上)か、深さの決まった行。道筋を後ろから決めます。
    let nextDepth = current >= 0 ? depth[current] + 1 : 0;
    for (let i = path.length - 1; i >= 0; i -= 1) {
      const index = path[i];
      depth[index] = nextDepth;
      state[index] = 2;
      nextDepth += 1;
    }
  }

  const childCount = new Int32Array(rowCount);
  for (let index = 0; index < rowCount; index += 1) {
    const parentIndex = parent[index];
    if (parentIndex >= 0) {
      childCount[parentIndex] += 1;
    }
  }

  return {
    rows,
    keys,
    parentKeys,
    keyToIndex,
    parent,
    depth,
    childCount,
    missingParentCount,
    missingParentTypeMismatchCount,
    cycleCount,
    duplicateKeyCount,
  };
};

// 型だけを替えたキー(数の 1 ↔ 文字列の '1')。数に読めない文字列はそのまま(見つからない)。
const alternateKeyType = (key: GridRowKey): GridRowKey => {
  if (typeof key === 'number') {
    return String(key);
  }
  const trimmed = key.trim();
  const asNumber = trimmed === '' ? Number.NaN : Number(trimmed);
  return Number.isFinite(asNumber) && String(asNumber) === trimmed ? asNumber : key;
};

// 2. 見せる行を決めます。matchedOrder は絞り込みで当たった行(rows の順)。null は絞り込みなし(全部)。
export const resolveTreeVisibility = <T,>(
  structure: TreeStructure<T>,
  matchedOrder: RowOrder | null,
): TreeVisibility => {
  const rowCount = structure.rows.length;
  const { parent, childCount } = structure;
  if (matchedOrder === null) {
    const includedOrder = new Int32Array(rowCount);
    let leafCount = 0;
    for (let index = 0; index < rowCount; index += 1) {
      includedOrder[index] = index;
      if (childCount[index] === 0) {
        leafCount += 1;
      }
    }
    const matchedLeafOrder = new Int32Array(leafCount);
    let cursor = 0;
    for (let index = 0; index < rowCount; index += 1) {
      if (childCount[index] === 0) {
        matchedLeafOrder[cursor] = index;
        cursor += 1;
      }
    }
    return {
      filtering: false,
      matched: null,
      included: null,
      includedOrder,
      matchedLeafOrder,
      matchedOrder: includedOrder,
      matchedCount: rowCount,
    };
  }
  const matched = new Uint8Array(rowCount);
  const included = new Uint8Array(rowCount);
  for (let pos = 0; pos < matchedOrder.length; pos += 1) {
    const index = matchedOrder[pos];
    if (index >= 0 && index < rowCount) {
      matched[index] = 1;
    }
  }
  // 変更(1.9.0 の実アプリの点検 T1-02 / T3-03 / T4-06。案 A「子も見せる」): 当たった行の下の行もすべて当たった行
  //   (結果)にします。名前で親を探すと、子が当たらない親は子の無い行になり、集計のセルが空で中を見られなかった(AG Grid の既定と
  //   同じ)。当たった祖先があるかを、祖先をたどって覚えながら決めます(1 = ある / 2 = ない。rows の順は親が先とは限らない)。
  const inherited = new Uint8Array(rowCount);
  const path: number[] = [];
  for (let index = 0; index < rowCount; index += 1) {
    if (inherited[index] !== 0) {
      continue;
    }
    path.length = 0;
    let current = index;
    let found = 2;
    while (current >= 0) {
      if (inherited[current] !== 0) {
        found = inherited[current];
        break;
      }
      if (matched[current] === 1) {
        found = 1;
        break;
      }
      path.push(current);
      current = parent[current];
    }
    if (current >= 0 && matched[current] === 1) {
      inherited[current] = 1;
    }
    for (let i = 0; i < path.length; i += 1) {
      inherited[path[i]] = found;
    }
  }
  let leafCount = 0;
  let matchedCount = 0;
  for (let index = 0; index < rowCount; index += 1) {
    if (inherited[index] !== 1) {
      continue;
    }
    matched[index] = 1;
    matchedCount += 1;
    if (childCount[index] === 0) {
      leafCount += 1;
    }
    let current = index;
    while (current >= 0 && included[current] === 0) {
      included[current] = 1;
      current = parent[current];
    }
  }
  let includedCount = 0;
  for (let index = 0; index < rowCount; index += 1) {
    includedCount += included[index];
  }
  const includedOrder = new Int32Array(includedCount);
  const matchedLeafOrder = new Int32Array(leafCount);
  const matchedRows = new Int32Array(matchedCount);
  let includedCursor = 0;
  let leafCursor = 0;
  let matchedCursor = 0;
  for (let index = 0; index < rowCount; index += 1) {
    if (included[index] === 1) {
      includedOrder[includedCursor] = index;
      includedCursor += 1;
    }
    if (matched[index] === 1) {
      matchedRows[matchedCursor] = index;
      matchedCursor += 1;
      if (childCount[index] === 0) {
        matchedLeafOrder[leafCursor] = index;
        leafCursor += 1;
      }
    }
  }
  return {
    filtering: true,
    matched,
    included,
    includedOrder,
    matchedLeafOrder,
    matchedOrder: matchedRows,
    matchedCount,
  };
};

// 追加(1.9.0 の実アプリの点検 T1-04 / T3-05。案 A「閉じた親の行番号に点」): rowKeys の行(未保存の行)の上にある閉じた親の
//   キーです(閉じた中の閉じた親も入れる = 外の親を開くと、中の閉じた親に点が移る)。絞り込みで見せない行は数えません
//   (開いても見えないため)。isOpen は元の行の番号で開いているか(絞り込みの間の開閉を含む)。
export const collectClosedAncestorKeys = <T,>(
  structure: Pick<TreeStructure<T>, 'keys' | 'keyToIndex' | 'parent' | 'childCount'>,
  included: Uint8Array | null,
  isOpen: (index: number) => boolean,
  rowKeys: Iterable<GridRowKey>,
): Set<GridRowKey> => {
  const result = new Set<GridRowKey>();
  const { keys, keyToIndex, parent, childCount } = structure;
  // 一度たどった親(その上もたどってある)。
  const visited = new Uint8Array(keys.length);
  for (const rowKey of rowKeys) {
    const index = keyToIndex.get(rowKey);
    if (index === undefined || (included !== null && included[index] === 0)) {
      continue;
    }
    let current = parent[index];
    while (current >= 0 && visited[current] === 0) {
      visited[current] = 1;
      if (childCount[current] > 0 && !isOpen(current)) {
        result.add(keys[current]);
      }
      current = parent[current];
    }
  }
  return result;
};

// 3. 親の集計です。当たった末端の行(絞り込みが無ければ全部の末端の行)を、その行の親すべてへ足します
//   (O(末端の行の数 × 深さ × 集計の列の数))。親の行自身の値は数えません。見せる親だけが結果に入ります
//   (当たった末端の行が無い親は、空の集計 = 合計は空・個数は 0)。カスタム集計の列があるときだけ親ごとに値と行を集めます。
export const resolveTreeAggregates = <T,>(
  structure: TreeStructure<T>,
  visibility: TreeVisibility,
  aggColumns: readonly GridColumn<T>[],
): TreeAggregates => {
  const aggCount = aggColumns.length;
  if (aggCount === 0) {
    return EMPTY_AGGREGATES;
  }
  const { rows, parent, childCount } = structure;
  const customFlags = aggColumns.map((column) => typeof column.aggFunc === 'function');
  const hasCustom = customFlags.includes(true);
  // 変更(1.9.0 の実アプリの点検 T2-04): 見せる親ごとの集計を、親の番号(slot)で引く型付き配列に持ちます(20 万行の木で、行を
  //   足すたび・セルを直すたびに Map と親ごとのオブジェクトを作り直し、1 回 50〜100ms と GC が掛かっていた)。値は末端の行ごとに
  //   1 回だけ数に読み、祖先をたどって足す順は前と同じ(合計の丸めも同じ)です。見せる親は空でも集計を持たせます(当たった末端の
  //   行が無い親 = 個数 0)。当たった末端の行の祖先は、どれも見せる親です。
  const { includedOrder, matchedLeafOrder } = visibility;
  const slotOf = new Int32Array(rows.length).fill(-1);
  let slotCount = 0;
  for (let pos = 0; pos < includedOrder.length; pos += 1) {
    const index = includedOrder[pos];
    if (childCount[index] > 0) {
      slotOf[index] = slotCount;
      slotCount += 1;
    }
  }
  const slotRows = new Int32Array(slotCount);
  for (let pos = 0; pos < includedOrder.length; pos += 1) {
    const index = includedOrder[pos];
    const slot = slotOf[index];
    if (slot >= 0) {
      slotRows[slot] = index;
    }
  }
  const cells = slotCount * aggCount;
  const counts = new Int32Array(cells);
  const numericCounts = new Int32Array(cells);
  const sums = new Float64Array(cells);
  const mins = new Float64Array(cells).fill(Infinity);
  const maxes = new Float64Array(cells).fill(-Infinity);
  // カスタム集計の列だけ、親ごとに値と行を集めます。
  const customValues: unknown[][] | null = hasCustom ? Array.from({ length: cells }, () => []) : null;
  const customRows: T[][] | null = hasCustom ? Array.from({ length: slotCount }, () => []) : null;
  const values = new Array<unknown>(aggCount);
  const numerics = new Float64Array(aggCount);
  const hasNumeric = new Uint8Array(aggCount);
  for (let pos = 0; pos < matchedLeafOrder.length; pos += 1) {
    const leaf = matchedLeafOrder[pos];
    const row = rows[leaf];
    for (let j = 0; j < aggCount; j += 1) {
      const value = getCellValue(row, aggColumns[j]);
      values[j] = value;
      const numeric = toAggregatableNumber(value);
      hasNumeric[j] = numeric === undefined ? 0 : 1;
      numerics[j] = numeric ?? 0;
    }
    let current = parent[leaf];
    while (current >= 0) {
      const slot = slotOf[current];
      if (slot >= 0) {
        const base = slot * aggCount;
        for (let j = 0; j < aggCount; j += 1) {
          const cell = base + j;
          counts[cell] += 1;
          if (hasNumeric[j] === 1) {
            const numeric = numerics[j];
            numericCounts[cell] += 1;
            sums[cell] += numeric;
            if (numeric < mins[cell]) {
              mins[cell] = numeric;
            }
            if (numeric > maxes[cell]) {
              maxes[cell] = numeric;
            }
          }
          if (customValues !== null && customFlags[j]) {
            customValues[cell].push(values[j]);
          }
        }
        if (customRows !== null) {
          customRows[slot].push(row);
        }
      }
      current = parent[current];
    }
  }
  const result = new Map<number, Record<string, unknown>>();
  const accumulator: BuiltinAggAccumulator = { count: 0, numericCount: 0, sum: 0, min: Infinity, max: -Infinity };
  for (let slot = 0; slot < slotCount; slot += 1) {
    // 原型の無いオブジェクト(列のキーが constructor / toString でも `key in aggregates` が原型の名前に当たらない)。
    const aggregates = Object.create(null) as Record<string, unknown>;
    const base = slot * aggCount;
    for (let j = 0; j < aggCount; j += 1) {
      const column = aggColumns[j];
      const cell = base + j;
      if (customFlags[j]) {
        aggregates[column.key] = (column.aggFunc as GridAggFunc<T>)({
          values: customValues?.[cell] ?? [],
          rows: customRows?.[slot] ?? [],
          column,
        });
      } else if (isBuiltinAggFuncName(column.aggFunc)) {
        accumulator.count = counts[cell];
        accumulator.numericCount = numericCounts[cell];
        accumulator.sum = sums[cell];
        accumulator.min = mins[cell];
        accumulator.max = maxes[cell];
        aggregates[column.key] = finalizeBuiltinAgg(column.aggFunc as GridAggFuncName, accumulator);
      }
    }
    result.set(slotRows[slot], aggregates);
  }
  return result;
};

// 4. きょうだいの並びを決めます。siblingOrder は見せる行を「並べたい順」に並べたもの(ソートの結果。ソートが無ければ
//   includedOrder = rows の順)。この順に親ごとの子の列へ配るので、子の列はその順になります。
export const layoutTree = <T,>(
  structure: TreeStructure<T>,
  visibility: TreeVisibility,
  siblingOrder: RowOrder,
): TreeLayout<T> => {
  const rowCount = structure.rows.length;
  const { parent } = structure;
  // 見せる子の数(親ごと)と一番上の行の数。
  const counts = new Int32Array(rowCount + 1);
  let rootCount = 0;
  for (let pos = 0; pos < siblingOrder.length; pos += 1) {
    const index = siblingOrder[pos];
    const parentIndex = parent[index];
    if (parentIndex < 0) {
      rootCount += 1;
    } else {
      counts[parentIndex + 1] += 1;
    }
  }
  const childStart = new Int32Array(rowCount + 1);
  for (let index = 0; index < rowCount; index += 1) {
    childStart[index + 1] = childStart[index] + counts[index + 1];
  }
  const childList = new Int32Array(childStart[rowCount]);
  const fill = new Int32Array(rowCount);
  const roots = new Int32Array(rootCount);
  const posInSet = new Int32Array(rowCount);
  const setSize = new Int32Array(rowCount);
  let rootCursor = 0;
  for (let pos = 0; pos < siblingOrder.length; pos += 1) {
    const index = siblingOrder[pos];
    const parentIndex = parent[index];
    if (parentIndex < 0) {
      roots[rootCursor] = index;
      rootCursor += 1;
      posInSet[index] = rootCursor;
      setSize[index] = rootCount;
    } else {
      const offset = fill[parentIndex];
      childList[childStart[parentIndex] + offset] = index;
      fill[parentIndex] = offset + 1;
      posInSet[index] = offset + 1;
      setSize[index] = childStart[parentIndex + 1] - childStart[parentIndex];
    }
  }
  return {
    structure,
    visibility,
    roots,
    childStart,
    childList,
    posInSet,
    setSize,
    includedCount: siblingOrder.length,
  };
};

// 行が開いているかを決める関数を作ります(見せる子のある行だけに呼ぶ)。
//   絞り込みの間: 当たった行までの親は開く(控えの条件が今の条件と同じなら、その控えの開閉を当てる)。
//   絞り込みの無いとき: overrides → base('default' は defaultOpenDepth)。
export const createTreeOpenResolver = <T,>(
  structure: Pick<TreeStructure<T>, 'keys' | 'depth'>,
  inputs: TreeOpenInputs,
): ((index: number) => boolean) => {
  const { keys, depth } = structure;
  const state = inputs.state;
  if (inputs.filterSignature !== null) {
    const filtered = state?.filtered;
    if (!filtered || filtered.signature !== inputs.filterSignature) {
      return () => true;
    }
    const baseOpen = filtered.base === 'open';
    const overrides = filtered.overrides;
    return (index) => overrides.get(keys[index]) ?? baseOpen;
  }
  const base = state?.base ?? 'default';
  const overrides = state?.overrides;
  const defaultDepth = inputs.defaultOpenDepth;
  const baseOpen =
    base === 'open'
      ? () => true
      : base === 'closed'
        ? () => false
        : defaultDepth === 'all'
          ? () => true
          : (index: number) => depth[index] < defaultDepth;
  if (!overrides || overrides.size === 0) {
    return baseOpen;
  }
  return (index) => overrides.get(keys[index]) ?? baseOpen(index);
};

// 5. 開閉を当てて表示の順へ広げます(深さ優先。深い木でも積み上げの配列で回す)。
export const flattenTree = <T,>(
  layout: TreeLayout<T>,
  isOpen: (index: number) => boolean,
): TreeDisplay<T> => {
  const rowCount = layout.structure.rows.length;
  const { roots, childStart, childList } = layout;
  const order = new Int32Array(layout.includedCount);
  const viewIndexOf = new Int32Array(rowCount).fill(-1);
  const open = new Uint8Array(rowCount);
  let cursor = 0;
  // 積み上げ: [子の列の今の位置, 子の列の終わり] の組(親ごと)。
  const stackPos: number[] = [];
  const stackEnd: number[] = [];
  const visit = (index: number): void => {
    viewIndexOf[index] = cursor;
    order[cursor] = index;
    cursor += 1;
    const start = childStart[index];
    const end = childStart[index + 1];
    if (end > start && isOpen(index)) {
      open[index] = 1;
      stackPos.push(start);
      stackEnd.push(end);
    }
  };
  for (let r = 0; r < roots.length; r += 1) {
    visit(roots[r]);
    while (stackPos.length > 0) {
      const top = stackPos.length - 1;
      const pos = stackPos[top];
      if (pos >= stackEnd[top]) {
        stackPos.pop();
        stackEnd.pop();
        continue;
      }
      stackPos[top] = pos + 1;
      visit(childList[pos]);
    }
  }
  return { layout, order: cursor === order.length ? order : order.subarray(0, cursor), viewIndexOf, open };
};

// 全部開いた表示の順(エクスポートと検索の対象。閉じた中の行も入る)。
export const flattenTreeAllOpen = <T,>(layout: TreeLayout<T>): TreeDisplay<T> => flattenTree(layout, () => true);

// 見せる子があるか(ビューの開閉の印を出すか)。
export const hasTreeChildren = <T,>(layout: TreeLayout<T>, index: number): boolean =>
  layout.childStart[index + 1] > layout.childStart[index];

// 閉じている親のキー(GridState.closedTreeRows。絞り込みに関係なく、絞り込みの無いときの開閉で、形の上の子のある行)。
export const collectClosedTreeRowKeys = <T,>(
  structure: Pick<TreeStructure<T>, 'keys' | 'depth' | 'childCount'>,
  inputs: Omit<TreeOpenInputs, 'filterSignature'>,
): GridRowKey[] => {
  const isOpen = createTreeOpenResolver(structure, { ...inputs, filterSignature: null });
  const closed: GridRowKey[] = [];
  const { childCount, keys } = structure;
  for (let index = 0; index < childCount.length; index += 1) {
    if (childCount[index] > 0 && !isOpen(index)) {
      closed.push(keys[index]);
    }
  }
  return closed;
};

// 行の祖先(近い順)の元の行の番号。
export const collectTreeAncestors = <T,>(structure: TreeStructure<T>, index: number): number[] => {
  const ancestors: number[] = [];
  let current = structure.parent[index] ?? -1;
  while (current >= 0) {
    ancestors.push(current);
    current = structure.parent[current];
  }
  return ancestors;
};

// 開閉の後にビューの行の番号を付け替えます。前の表示で row にあった行が、後の表示でどこにあるか。隠れたら見えている一番近い
//   祖先(閉じた親)へ。前の表示に無い番号(はみ出し)は後の表示の行の数の中へ詰めます。
export const mapTreeViewRow = <T,>(prev: TreeDisplay<T>, next: TreeDisplay<T>, row: number): number => {
  const last = next.order.length - 1;
  if (last < 0) {
    return 0;
  }
  const source = row >= 0 && row < prev.order.length ? prev.order[row] : undefined;
  if (source === undefined) {
    return Math.min(Math.max(row, 0), last);
  }
  let current = source;
  const parent = next.layout.structure.parent;
  while (current >= 0) {
    const view = next.viewIndexOf[current] ?? -1;
    if (view >= 0) {
      return view;
    }
    current = parent[current] ?? -1;
  }
  return Math.min(Math.max(row, 0), last);
};

// 開閉の後に、アクティブセルと選択(セルの範囲 / 行の範囲)を行で付け替えます(エンジンの reducer の包みから呼ぶ)。閉じて隠れた
//   行にあったものは閉じた親へ。列の範囲・編集中のセル(editController が行のキーで付いていく)はそのまま。変わらなければ同じ state。
export const followTreeRowsAfterToggle = <T,>(
  state: GridUiState,
  before: TreeDisplay<T>,
  after: TreeDisplay<T>,
): GridUiState => {
  const { activeCell, selection } = state;
  if (before === after || (activeCell === null && selection === null)) {
    return state;
  }
  const map = (row: number) => mapTreeViewRow(before, after, row);
  let changed = false;
  let nextActive = activeCell;
  if (activeCell !== null) {
    const row = map(activeCell.row);
    if (row !== activeCell.row) {
      nextActive = { ...activeCell, row };
      changed = true;
    }
  }
  let nextSelection = selection;
  if (selection?.type === 'cell') {
    const startRow = map(selection.range.start.row);
    const endRow = map(selection.range.end.row);
    if (startRow !== selection.range.start.row || endRow !== selection.range.end.row) {
      nextSelection = {
        type: 'cell',
        range: {
          start: { ...selection.range.start, row: startRow },
          end: { ...selection.range.end, row: endRow },
        },
      };
      changed = true;
    }
  } else if (selection?.type === 'row') {
    const startRow = map(selection.startRow);
    const endRow = map(selection.endRow);
    if (startRow !== selection.startRow || endRow !== selection.endRow) {
      nextSelection = { type: 'row', startRow, endRow };
      changed = true;
    }
  }
  return changed ? { ...state, activeCell: nextActive, selection: nextSelection } : state;
};

// 開閉の状態を変えます(reducer から呼ぶ純関数)。filterSignature が null 以外なら絞り込みの間の控えへ(条件が変わっていたら
//   控えを作り直す)。
export const setTreeRowsOpenState = (
  state: GridTreeOpenState | undefined,
  rowKeys: readonly GridRowKey[],
  open: boolean,
  filterSignature: string | null,
): GridTreeOpenState | undefined => {
  if (rowKeys.length === 0) {
    return state;
  }
  if (filterSignature !== null) {
    const current = state?.filtered;
    const filtered =
      current && current.signature === filterSignature
        ? current
        : { signature: filterSignature, base: 'open' as const, overrides: new Map<GridRowKey, boolean>() };
    if (filtered === current && rowKeys.every((key) => filtered.overrides.get(key) === open)) {
      return state;
    }
    const overrides = new Map(filtered.overrides);
    for (const key of rowKeys) {
      overrides.set(key, open);
    }
    return {
      base: state?.base ?? 'default',
      overrides: state?.overrides ?? new Map(),
      filtered: { signature: filterSignature, base: filtered.base, overrides },
    };
  }
  const currentOverrides = state?.overrides;
  if (currentOverrides && rowKeys.every((key) => currentOverrides.get(key) === open)) {
    return state;
  }
  const overrides = new Map(currentOverrides ?? []);
  for (const key of rowKeys) {
    overrides.set(key, open);
  }
  return { base: state?.base ?? 'default', overrides, filtered: state?.filtered ?? null };
};

// すべて開く / 閉じる。
export const setAllTreeRowsOpenState = (
  state: GridTreeOpenState | undefined,
  open: boolean,
  filterSignature: string | null,
): GridTreeOpenState | undefined => {
  const base = open ? ('open' as const) : ('closed' as const);
  if (filterSignature !== null) {
    const filtered = state?.filtered;
    if (filtered && filtered.signature === filterSignature && filtered.base === base && filtered.overrides.size === 0) {
      return state;
    }
    return {
      base: state?.base ?? 'default',
      overrides: state?.overrides ?? new Map(),
      filtered: { signature: filterSignature, base, overrides: new Map() },
    };
  }
  if (state && state.base === base && state.overrides.size === 0) {
    return state;
  }
  return { base, overrides: new Map(), filtered: state?.filtered ?? null };
};

// 閉じた行のキーから状態を作ります(initialState / applyState の closedTreeRows。ほかの行は開く)。
export const treeOpenStateFromClosedKeys = (keys: Iterable<GridRowKey>): GridTreeOpenState => {
  const overrides = new Map<GridRowKey, boolean>();
  for (const key of keys) {
    overrides.set(key, false);
  }
  return { base: 'open', overrides, filtered: null };
};

// 追加(1.9.0): 列幅の自動調整で木の列の文字の左に足す幅(見えている行の一番深い字下げ + 開閉の印)。字下げ 1 つの幅は
//   トークン --ssg-tree-indent(読めなければ 16px)、印は 18px + 間 2px(styles.css の .ssg-tree-toggle)。
export const TREE_TOGGLE_SLOT_PX = 20;
const DEFAULT_TREE_INDENT_PX = 16;

export const createTreeAutosizeLeadingWidth = <T,>(display: Pick<TreeDisplay<T>, 'order' | 'layout'>, columnKey: string) => {
  const { order } = display;
  const { depth } = display.layout.structure;
  let maxDepth = 0;
  for (let index = 0; index < order.length; index += 1) {
    const level = depth[order[index]];
    if (level > maxDepth) {
      maxDepth = level;
    }
  }
  return (column: GridColumn<T>, gridRoot: HTMLElement | null): number => {
    if (column.key !== columnKey) {
      return 0;
    }
    let indent = DEFAULT_TREE_INDENT_PX;
    if (gridRoot && maxDepth > 0) {
      const token = Number.parseFloat(getComputedStyle(gridRoot).getPropertyValue('--ssg-tree-indent'));
      if (Number.isFinite(token) && token >= 0) {
        indent = token;
      }
    }
    return maxDepth * indent + TREE_TOGGLE_SLOT_PX;
  };
};

// 追加(1.9.0): 子を持つ行の集計のある列のセルを読み取り専用にする canEditCell です(編集・貼り付け・フィル・Delete の対象外)。
//   ほかのセルは利用側の canEditCell のまま。context の sourceRowIndex(元の行の番号)で形の子の数を引きます。木の列
//   (treeColumnKey)は aggFunc があっても集計を出さないので、子を持つ行も編集できます。
export type TreeCanEditCell<T> = (
  rowIndex: number,
  colIndex: number,
  row: T,
  column: GridColumn<T>,
  context: { sourceRowIndex: number; rowKey: GridRowKey },
) => boolean;

export const createTreeCanEditCell = <T,>(
  structure: Pick<TreeStructure<T>, 'childCount'>,
  canEditCell: TreeCanEditCell<T> | undefined,
  treeColumnKey?: string | undefined,
): TreeCanEditCell<T> => {
  const { childCount } = structure;
  return (rowIndex, colIndex, row, column, context) => {
    if (column.aggFunc != null && column.key !== treeColumnKey && (childCount[context.sourceRowIndex] ?? 0) > 0) {
      return false;
    }
    return canEditCell ? canEditCell(rowIndex, colIndex, row, column, context) : true;
  };
};

// 追加(1.9.0): ツリーデータが効かない理由(開発時の警告)。treeData を渡したときだけ見ます。rowGroup / labelRow / 行ドラッグは
//   ツリーデータが勝ち(それらが効かない)、serverSide と rowKeyGetter の無いときはツリーデータが効きません。
//   変更(1.9.0 の実アプリの点検 T4-02 / T5-07): treeData.column の列が columns に無いとき('column'。字下げと開閉の印が出ない)。
export type TreeDataProblem = 'serverSide' | 'rowKeyGetter' | 'rowGroup' | 'labelRow' | 'rowDrag' | 'column';

export const resolveTreeDataProblems = (inputs: {
  isServerSide: boolean;
  hasRowKeyGetter: boolean;
  hasRowGroup: boolean;
  hasLabelRow: boolean;
  hasRowDrag: boolean;
  hasTreeColumn: boolean;
}): TreeDataProblem[] => {
  const problems: TreeDataProblem[] = [];
  if (!inputs.hasTreeColumn) {
    problems.push('column');
  }
  if (inputs.isServerSide) {
    problems.push('serverSide');
  } else if (!inputs.hasRowKeyGetter) {
    problems.push('rowKeyGetter');
  }
  if (inputs.hasRowGroup) {
    problems.push('rowGroup');
  }
  if (inputs.hasLabelRow) {
    problems.push('labelRow');
  }
  if (inputs.hasRowDrag) {
    problems.push('rowDrag');
  }
  return problems;
};

// 開発時の警告の文(日本語の行 + 英語の行)。
export const describeTreeDataProblem = (problem: TreeDataProblem, columnKey?: string): string => {
  switch (problem) {
    case 'column':
      return (
        `[SpreadsheetGrid] treeData.column の列「${String(columnKey)}」が columns にありません(字下げと開閉の印を出す列が無いので、開閉の印が出ません)。\n` +
        `[SpreadsheetGrid] treeData.column "${String(columnKey)}" is not in columns. Without that column there is no indent or open / close toggle.`
      );
    case 'serverSide':
      return (
        '[SpreadsheetGrid] treeData は serverSide(dataSource)では使えません(平らな表のまま描きます)。\n' +
        '[SpreadsheetGrid] treeData does not work with serverSide (dataSource). The rows are shown flat.'
      );
    case 'rowKeyGetter':
      return (
        '[SpreadsheetGrid] treeData には rowKeyGetter が要ります(親の行をキーで探すため。指定するまで平らな表のままです)。\n' +
        '[SpreadsheetGrid] treeData needs rowKeyGetter (parents are looked up by row key). The rows are shown flat until you set it.'
      );
    case 'rowGroup':
      return (
        '[SpreadsheetGrid] treeData と列の rowGroup は一緒に使えません(ツリーデータを使い、rowGroup は効きません)。\n' +
        '[SpreadsheetGrid] treeData cannot be combined with a column rowGroup. Tree data is used and rowGroup has no effect.'
      );
    case 'labelRow':
      return (
        '[SpreadsheetGrid] treeData と labelRow は一緒に使えません(ツリーデータを使い、ラベル行はふつうの行として描きます)。\n' +
        '[SpreadsheetGrid] treeData cannot be combined with labelRow. Tree data is used and label rows are drawn as normal rows.'
      );
    case 'rowDrag':
      return (
        '[SpreadsheetGrid] treeData と enableRowDrag は一緒に使えません(ツリーデータを使い、行のドラッグは出ません)。\n' +
        '[SpreadsheetGrid] treeData cannot be combined with enableRowDrag. Tree data is used and row dragging is off.'
      );
  }
};

// 追加(1.9.0): 木の形の問題(開発時の警告)。親のキーが rows に無い行・循環・同じキーの行。
export const describeTreeStructureProblems = <T,>(
  structure: Pick<
    TreeStructure<T>,
    'missingParentCount' | 'missingParentTypeMismatchCount' | 'cycleCount' | 'duplicateKeyCount'
  >,
): { id: string; message: string }[] => {
  const problems: { id: string; message: string }[] = [];
  if (structure.missingParentCount > 0) {
    // 変更(1.9.0 の実アプリの点検 T4-11 / T5-08): 型だけが違うキー(行のキーは数、親のキーは文字列など)を名指しします
    //   (キーは === で比べるので、1 と '1' は別のキー)。
    const mismatch = structure.missingParentTypeMismatchCount;
    problems.push({
      id: 'treeMissingParent',
      message:
        `[SpreadsheetGrid] treeData: 親のキーが rows に無い行が ${structure.missingParentCount} 行あります(一番上に出します)。` +
        (mismatch > 0
          ? `そのうち ${mismatch} 行は、親のキーの型が行のキーと違います(数の 1 と文字列の '1' は別のキー)。getParentKey は rowKeyGetter と同じ型のキーを返してください。`
          : '') +
        '\n' +
        `[SpreadsheetGrid] treeData: ${structure.missingParentCount} row(s) have a parent key that is not in rows. They are shown at the top level.` +
        (mismatch > 0
          ? ` In ${mismatch} of them, the parent key has a different type from the row keys (the number 1 and the string '1' are different keys). getParentKey must return keys of the same type as rowKeyGetter.`
          : ''),
    });
  }
  if (structure.cycleCount > 0) {
    problems.push({
      id: 'treeCycle',
      message:
        `[SpreadsheetGrid] treeData: 親をたどると自分に戻る行があります(${structure.cycleCount} か所。切って一番上に出します)。\n` +
        `[SpreadsheetGrid] treeData: some rows are their own ancestor (${structure.cycleCount} cycle(s)). The cycle is cut and the row is shown at the top level.`,
    });
  }
  if (structure.duplicateKeyCount > 0) {
    problems.push({
      id: 'treeDuplicateKey',
      message:
        `[SpreadsheetGrid] treeData: 同じ行のキーが ${structure.duplicateKeyCount} 行あります(子は最初の行に付きます)。rowKeyGetter は行ごとに違うキーを返してください。\n` +
        `[SpreadsheetGrid] treeData: ${structure.duplicateKeyCount} row(s) share a row key. Children attach to the first row. rowKeyGetter must return a unique key per row.`,
    });
  }
  return problems;
};
