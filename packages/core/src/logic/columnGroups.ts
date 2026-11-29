// 追加(1.6.0 / 列見出しの多段化): 列のグループ(columnGroups prop)の段を組み立てる純粋なロジックです(React / Solid 版で共有)。
//   - buildColumnGroupTree: 定義の木 → グループの一覧・列ごとの祖先(上の段から)・段の数。
//   - resolveCollapsedColumnKeys: 閉じたグループで隠す列(閉じたグループのうち一番外側のものが残す列だけを出す)。
//   - resolveColumnGroupCells: ペインの列の並びから、段ごとの見出しのセル(続いている同じグループを 1 つ)。
//   - columnHeaderSpanRows: 列見出しを上へ何段ぶん伸ばすか(グループに入らない列・浅いグループの列)。
//   - resolveColumnGroupDropPlacement / computeColumnBlockReorderedKeys: 列とグループを引いて動かすときの、置ける所と並び。
//   段の数は定義の深さで決まり、開閉・列の表示・固定で変わりません。
import type { GridColumn, GridColumnGroup, GridUiState } from '../model/gridTypes.unbound';
import { getColumnPane, type ColumnPane } from './geometry';
import type { ColumnGroupNode, ColumnGroupResizeStart, ColumnGroupTree } from './columnGroupCells';

export {
  buildColumnGroupExportRows,
  columnHeaderSpanRows,
  isColumnGroupOpen,
  resolveColumnGroupCells,
  type ColumnGroupCell,
  type ColumnGroupExportCell,
  type ColumnGroupNode,
  type ColumnGroupPaneEntry,
  type ColumnGroupResizeStart,
  type ColumnGroupTree,
} from './columnGroupCells';

// 型だけの宣言です(ブラウザに process は無く、利用側のバンドラが process.env.NODE_ENV を文字列へ置き換える)。
declare const process: { env: { NODE_ENV?: string } };

// 呼び出す側も process.env.NODE_ENV で囲みます(文を本番のビルドに残さないため)。
//   修正(1.6.0 のレビュー): 同じ文の警告は 1 回だけにします(定義をインラインで渡すと描くたびに木を作り直し、同じ警告が並んでいた)。
let warned: Set<string> | null = null;
const warn = (ja: string, en: string): void => {
  warned ??= new Set();
  if (warned.has(ja)) return;
  warned.add(ja);
  console.warn(`[spreadsheet-grid] ${ja}\n[spreadsheet-grid] ${en}`);
};

// 定義から木を作ります。列が 1 つも無いグループは段に数えません(定義が空・列が無ければ null)。
//   同じグループの key・同じ列を 2 度書いたときは先に書いた方だけ使います(開発時に警告)。
//   修正(1.6.0 のレビュー): knownColumnKeys(列定義 columns の key)を渡すと、そこに無い列は木に入れません(書き間違いの列だけの
//   グループで段が 1 つ増えて空の帯が出ていた。知らせるのは warnUnknownColumnGroupKeys)。
export const buildColumnGroupTree = (
  definitions: readonly GridColumnGroup[] | null | undefined,
  knownColumnKeys?: ReadonlySet<string> | null | undefined,
): ColumnGroupTree | null => {
  if (!definitions || definitions.length === 0) {
    return null;
  }
  const groups = new Map<string, ColumnGroupNode>();
  const pathByColumn = new Map<string, readonly ColumnGroupNode[]>();
  let depth = 0;
  let hasCollapsible = false;

  const visit = (definition: GridColumnGroup, parent: ColumnGroupNode | null, path: ColumnGroupNode[]): string[] => {
    if (groups.has(definition.key)) {
      // 警告の文は本番のビルドに残さない(呼び出しごと消す)。
      if (process.env.NODE_ENV !== 'production') {
        warn(
          `columnGroups: グループの key \`${definition.key}\` が 2 回あります。後のものを使いません。`,
          `columnGroups: the group key \`${definition.key}\` appears twice. The later one is ignored.`,
        );
      }
      return [];
    }
    const collapsible = definition.collapsible !== undefined && definition.collapsible !== false;
    const keep =
      typeof definition.collapsible === 'object' && definition.collapsible !== null && definition.collapsible.keep
        ? [...definition.collapsible.keep]
        : null;
    const leafKeys: string[] = [];
    const node: ColumnGroupNode = {
      key: definition.key,
      title: definition.title,
      level: parent === null ? 0 : parent.level + 1,
      parent,
      definition,
      leafKeys,
      collapsible,
      keepKeys: keep,
    };
    groups.set(definition.key, node);
    const childPath = [...path, node];
    for (const child of definition.children) {
      if (typeof child === 'string') {
        if (knownColumnKeys && !knownColumnKeys.has(child)) {
          continue;
        }
        if (pathByColumn.has(child)) {
          if (process.env.NODE_ENV !== 'production') {
            warn(
              `columnGroups: 列 \`${child}\` が 2 つのグループに入っています。先のグループだけに入れます。`,
              `columnGroups: the column \`${child}\` is in two groups. It stays in the first one.`,
            );
          }
          continue;
        }
        pathByColumn.set(child, childPath);
        leafKeys.push(child);
        depth = Math.max(depth, childPath.length);
      } else {
        leafKeys.push(...visit(child, node, childPath));
      }
    }
    if (leafKeys.length === 0) {
      // 列の無いグループは段に出しません(木からも外す)。
      groups.delete(definition.key);
      return [];
    }
    // 修正(1.6.0 の実アプリの点検 G6-03): 閉じても隠す列が無いグループ(列が 1 つ / keep がすべての列)は開閉できないものとして
    //   扱います(押しても何も変わらない開閉のボタンが出ていた)。
    if (collapsible && (leafKeys.length < 2 || (keep !== null && leafKeys.every((key) => keep.includes(key))))) {
      node.collapsible = false;
    }
    if (node.collapsible) {
      hasCollapsible = true;
    }
    return leafKeys;
  };

  for (const definition of definitions) {
    visit(definition, null, []);
  }
  if (depth === 0) {
    return null;
  }
  return { depth, groups, pathByColumn, hasCollapsible };
};

// 開発時だけ: 列定義に無い列の key を書いたグループを知らせます(打ち間違いに気づけるように)。
//   変更(1.6.0 のレビュー): 木には列定義にある列だけが入るので、定義をたどって探します。
export const warnUnknownColumnGroupKeys = (
  definitions: readonly GridColumnGroup[] | null | undefined,
  columns: readonly { key: string }[],
): void => {
  if (process.env.NODE_ENV === 'production' || !definitions || definitions.length === 0) {
    return;
  }
  const known = new Set(columns.map((column) => column.key));
  const unknown: string[] = [];
  const visit = (definition: GridColumnGroup) => {
    for (const child of definition.children) {
      if (typeof child === 'string') {
        if (!known.has(child) && !unknown.includes(child)) unknown.push(child);
      } else {
        visit(child);
      }
    }
  };
  definitions.forEach(visit);
  if (unknown.length === 0) {
    return;
  }
  const list = unknown.map((key) => `\`${key}\``).join(', ');
  warn(
    // 修正(1.6.0 の実アプリの点検 G4-06 / G3-07): 日本語の条件が逆に読めた・英語が 1 つでも複数形だった。
    `columnGroups: 列定義(columns)に無い列 ${list} があります(無視します。書き間違いでないか確かめてください)。`,
    `columnGroups: ${list} ${unknown.length === 1 ? 'is' : 'are'} not in the columns (ignored; check for typos).`,
  );
};

// 閉じたグループで残す列(このグループの列のうち、今表示している列。keep が無い / どれも表示していなければ画面の並びで先頭の 1 列)。
const resolveKeptKeys = (
  group: ColumnGroupNode,
  isShown: (key: string) => boolean,
  order: ReadonlyMap<string, number>,
): ReadonlySet<string> => {
  const leaves = new Set(group.leafKeys);
  const kept = (group.keepKeys ?? []).filter((key) => leaves.has(key) && isShown(key));
  if (kept.length > 0) {
    return new Set(kept);
  }
  let first: string | null = null;
  let firstOrder = Number.POSITIVE_INFINITY;
  for (const key of group.leafKeys) {
    const position = order.get(key);
    if (position !== undefined && position < firstOrder && isShown(key)) {
      first = key;
      firstOrder = position;
    }
  }
  return first === null ? new Set() : new Set([first]);
};

// 閉じたグループで隠す列の key。列の祖先のうち一番外側の閉じたグループが残す列だけを出します(内側の開閉は外側が閉じている
//   間は効かない)。閉じたグループはいつも 1 列以上を残します(見出しが消えて開き直せなくならないように)。
//   columns は表示しうる列(行のグループ化の間はグループ元の列 rowGroup を除く。除かないと、表示から外れたグループ元の列を
//   残す列に選んでグループの見出しごと消えていた = 1.6.0 のレビュー)。何も隠さないときは null。
export const resolveCollapsedColumnKeys = (
  tree: ColumnGroupTree | null,
  closedKeys: ReadonlySet<string> | null | undefined,
  columns: readonly Pick<GridColumn<unknown>, 'key' | 'visible' | 'pinned'>[],
): ReadonlySet<string> | null => {
  if (tree === null || !tree.hasCollapsible || !closedKeys || closedKeys.size === 0) {
    return null;
  }
  // 画面の並び(左の固定 → 中央 → 右の固定。各ペインの中は columns の順)。
  const order = new Map<string, number>();
  const shown = new Set<string>();
  columns.forEach((column, index) => {
    const paneRank = column.pinned === 'left' ? 0 : column.pinned === 'right' ? 2 : 1;
    order.set(column.key, paneRank * columns.length + index);
    if (column.visible !== false) {
      shown.add(column.key);
    }
  });
  const isShown = (key: string) => shown.has(key);
  const keptByGroup = new Map<ColumnGroupNode, ReadonlySet<string>>();
  const hidden = new Set<string>();
  for (const [key, path] of tree.pathByColumn) {
    const outermostClosed = path.find((group) => group.collapsible && closedKeys.has(group.key));
    if (outermostClosed === undefined) {
      continue;
    }
    let kept = keptByGroup.get(outermostClosed);
    if (kept === undefined) {
      kept = resolveKeptKeys(outermostClosed, isShown, order);
      keptByGroup.set(outermostClosed, kept);
    }
    if (!kept.has(key)) {
      hidden.add(key);
    }
  }
  return hidden.size > 0 ? hidden : null;
};

// 追加(1.6.0 の実アプリの点検 G5-01 / G3-01): 列のグループを開閉した後、アクティブセル・選択・編集中のセル・選択のドラッグの
//   起点を列の key で付いていかせます(これまでは列の位置(番号)のまま残り、別の列を選んだまま Delete や入力で書いていた。
//   serverSide ではそのまま保存された)。prevKeys / nextKeys は開閉の前 / 後の画面の列の並び(orderedColumns の key)。
//   隠れた列にあったものは、その列を隠したグループが残す列のうち元の並びで一番近い列へ(無ければ右、次に左の近い列)。
//   選択の範囲は、選んでいた列のうち残った列の両端までにします(選んでいない列を選択に入れない = Delete で消さない。開いて間に
//   列が出たら広がる。残った列が無いときだけ、両端をそれぞれ付け替える)。選択の中の隠れた列にあったアクティブセルは、選択に
//   残った列へ寄せます。編集中のセルの列が隠れたときはそのまま
//   (編集の部品が列の key で探して閉じる)。変わらなければ同じ state を返します。
export const followColumnKeysAfterColumnGroupChange = (
  tree: ColumnGroupTree,
  state: GridUiState,
  prevKeys: readonly string[],
  nextKeys: readonly string[],
): GridUiState => {
  const { activeCell, selection, editingCell, dragState } = state;
  if (nextKeys.length === 0 || (activeCell === null && selection === null && editingCell === null && dragState === null)) {
    return state;
  }
  const nextIndex = new Map(nextKeys.map((key, index) => [key, index]));
  const prevIndex = new Map(prevKeys.map((key, index) => [key, index]));
  const last = nextKeys.length - 1;
  const mapCol = (col: number): number => {
    const key = prevKeys[col];
    if (key === undefined) return Math.min(col, last);
    const direct = nextIndex.get(key);
    if (direct !== undefined) return direct;
    const closer = tree.pathByColumn.get(key)?.find((group) => group.collapsible && state.closedColumnGroupKeys?.has(group.key));
    let best = -1;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const leaf of closer?.leafKeys ?? []) {
      const index = nextIndex.get(leaf);
      if (index === undefined) continue;
      const before = prevIndex.get(leaf);
      const distance = before === undefined ? Number.MAX_SAFE_INTEGER : Math.abs(before - col);
      if (distance < bestDistance) {
        best = index;
        bestDistance = distance;
      }
    }
    if (best >= 0) return best;
    for (let index = col + 1; index < prevKeys.length; index += 1) {
      const found = nextIndex.get(prevKeys[index] ?? '');
      if (found !== undefined) return found;
    }
    for (let index = col - 1; index >= 0; index -= 1) {
      const found = nextIndex.get(prevKeys[index] ?? '');
      if (found !== undefined) return found;
    }
    return Math.min(col, last);
  };
  // 範囲 [a, b](向きはそのまま): 残った列の両端。残った列が無ければ両端をそれぞれ付け替える。
  const mapSpan = (a: number, b: number): [number, number] => {
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    let nextLo = Number.POSITIVE_INFINITY;
    let nextHi = -1;
    for (let index = lo; index <= hi; index += 1) {
      const found = nextIndex.get(prevKeys[index] ?? '');
      if (found === undefined) continue;
      if (found < nextLo) nextLo = found;
      if (found > nextHi) nextHi = found;
    }
    if (nextHi < 0) {
      const x = mapCol(lo);
      const y = mapCol(hi);
      nextLo = Math.min(x, y);
      nextHi = Math.max(x, y);
    }
    return a <= b ? [nextLo, nextHi] : [nextHi, nextLo];
  };
  // 選択の中の隠れた列にあったアクティブセルは、選択に残った列のうち元の並びで一番近い列へ(選んでいない列へ出さない)。
  const selectedSpan =
    selection?.type === 'cell'
      ? [Math.min(selection.range.start.col, selection.range.end.col), Math.max(selection.range.start.col, selection.range.end.col)]
      : selection?.type === 'col'
        ? [Math.min(selection.startCol, selection.endCol), Math.max(selection.startCol, selection.endCol)]
        : null;
  const mapActiveCol = (col: number): number => {
    const key = prevKeys[col];
    if (selectedSpan === null || key === undefined || nextIndex.has(key) || col < selectedSpan[0] || col > selectedSpan[1]) {
      return mapCol(col);
    }
    for (let distance = 1; distance <= selectedSpan[1] - selectedSpan[0]; distance += 1) {
      for (const index of [col - distance, col + distance]) {
        if (index < selectedSpan[0] || index > selectedSpan[1]) continue;
        const found = nextIndex.get(prevKeys[index] ?? '');
        if (found !== undefined) return found;
      }
    }
    return mapCol(col);
  };
  let changed = false;
  const mapCell = <C extends { row: number; col: number }>(cell: C, map: (col: number) => number = mapCol): C => {
    const col = map(cell.col);
    if (col === cell.col) return cell;
    changed = true;
    return { ...cell, col };
  };
  const nextActive = activeCell === null ? null : mapCell(activeCell, mapActiveCol);
  const editingKey = editingCell === null ? undefined : prevKeys[editingCell.col];
  const nextEditing =
    editingCell === null || editingKey === undefined || !nextIndex.has(editingKey) ? editingCell : mapCell(editingCell);
  let nextSelection = selection;
  if (selection?.type === 'cell') {
    const [startCol, endCol] = mapSpan(selection.range.start.col, selection.range.end.col);
    if (startCol !== selection.range.start.col || endCol !== selection.range.end.col) {
      changed = true;
      nextSelection = {
        type: 'cell',
        range: { start: { ...selection.range.start, col: startCol }, end: { ...selection.range.end, col: endCol } },
      };
    }
  } else if (selection?.type === 'col') {
    const [startCol, endCol] = mapSpan(selection.startCol, selection.endCol);
    if (startCol !== selection.startCol || endCol !== selection.endCol) {
      changed = true;
      nextSelection = { type: 'col', startCol, endCol };
    }
  }
  let nextDrag = dragState;
  if (dragState?.type === 'selection' && dragState.selectionKind === 'cell') {
    const anchor = mapCell(dragState.anchor);
    if (anchor !== dragState.anchor) nextDrag = { ...dragState, anchor };
  } else if (dragState?.type === 'selection' && dragState.selectionKind === 'col') {
    const anchorCol = mapCol(dragState.anchorCol);
    if (anchorCol !== dragState.anchorCol) {
      changed = true;
      nextDrag = { ...dragState, anchorCol };
    }
  }
  if (!changed) return state;
  return { ...state, activeCell: nextActive, editingCell: nextEditing, selection: nextSelection, dragState: nextDrag };
};

// ── 列とグループを引いて動かす ─────────────────────────

// 動かすもの: 列 1 つ(祖先 = その列のグループ)か、グループ 1 つの列(祖先 = そのグループとそれより上のグループ)。
export type ColumnGroupDragItem = {
  // 動かす列の key(グループならこのペインにあるそのグループの列。非表示の列を含む)。
  keys: ReadonlySet<string>;
  // 動かすものが入っているグループ(上の段から)。列なら列の祖先、グループならそのグループの祖先とそのグループ自身(固定の
  //   境目で分かれたグループの片方を、もう片方のあるペインへ動かすときに、もう片方の隣へ寄せるため)。
  ancestors: readonly ColumnGroupNode[];
};

export const resolveColumnDragItem = (tree: ColumnGroupTree, columnKey: string): ColumnGroupDragItem => ({
  keys: new Set([columnKey]),
  ancestors: tree.pathByColumn.get(columnKey) ?? [],
});

// グループを動かすときは、そのグループの列のうち同じペインにある列をまとめて動かします(閉じて隠した列・非表示の列も一緒に)。
export const resolveColumnGroupDragItem = <T,>(
  tree: ColumnGroupTree,
  groupKey: string,
  columns: readonly GridColumn<T>[],
  pane: ColumnPane,
): ColumnGroupDragItem | null => {
  const group = tree.groups.get(groupKey);
  if (!group) {
    return null;
  }
  const leaves = new Set(group.leafKeys);
  const keys = new Set<string>();
  for (const column of columns) {
    if (leaves.has(column.key) && getColumnPane(column) === pane) {
      keys.add(column.key);
    }
  }
  if (keys.size === 0) {
    return null;
  }
  const ancestors: ColumnGroupNode[] = [];
  for (let node: ColumnGroupNode | null = group; node !== null; node = node.parent) {
    ancestors.unshift(node);
  }
  return { keys, ancestors };
};

// 追加(1.6.0): 引いて離した先。slot は画面の並び(entryKeys)の slot、anchorKey は実際に入れる位置(そのペインの全列の並びで、
//   動かす列を除いたこの列の手前。null = ペインの末尾)。画面に出ていない列(非表示・閉じたグループで隠した列)の前後も見て
//   決めるので、隠れた列をはさむ所でも、よそのグループの中へ入ったりグループの外へ出たりしません。
export type ColumnGroupDropPlacement = {
  slot: number;
  anchorKey: string | null;
};

// rest(動かす列を除いたペインの全列の並び)の position(rest[position] の手前)に置けるか。グループは key で比べます(定義を
//   インラインで渡すと描くたびに木を作り直すので、ドラッグを始めたときの木の node と今の木の node は別のもの = 1.6.0 のレビュー)。
//   (a) 両隣の列がどちらも入っているグループは、動かすものの祖先でなければならない(よそのグループの途中へ入らない)。
//   (b) 動かすものの祖先のグループで、このペインにほかの列があるものは、隣のどちらかがそのグループの列でなければならない
//       (グループの外へ出ない)。このペインにそのグループの列が無ければ(固定の境目をまたいで移すとき)どこでもよい。
const isDropPositionAllowed = (
  tree: ColumnGroupTree,
  item: ColumnGroupDragItem,
  rest: readonly string[],
  position: number,
  ancestorsInPane: readonly ColumnGroupNode[],
): boolean => {
  const leftKey = rest[position - 1];
  const rightKey = rest[position];
  const leftPath = leftKey === undefined ? [] : (tree.pathByColumn.get(leftKey) ?? []);
  const rightPath = rightKey === undefined ? [] : (tree.pathByColumn.get(rightKey) ?? []);
  // (a) 両隣の共通の祖先(path は上の段から同じ並び)。
  for (let level = 0; level < Math.min(leftPath.length, rightPath.length); level += 1) {
    const groupKey = leftPath[level]?.key;
    if (groupKey === undefined || groupKey !== rightPath[level]?.key) break;
    if (item.ancestors[level]?.key !== groupKey) {
      return false;
    }
  }
  // (b)
  for (const group of ancestorsInPane) {
    if (leftPath[group.level]?.key !== group.key && rightPath[group.level]?.key !== group.key) {
      return false;
    }
  }
  return true;
};

// 引いた先の slot を、置ける所のうち一番近い slot へ寄せます(同じ距離なら左)。範囲 [min, max] に置ける所が無ければ null
//   (このペインには置けない)。entryKeys はペインの列の key(画面の並び。合成列を含む)、paneKeys はそのペインの全列の key
//   (列定義の並び。非表示の列・閉じたグループで隠した列を含む。省略すると entryKeys と同じ)。画面の slot の両隣の間に隠れた列が
//   あれば、その間で置ける位置のうち右の列に一番近い所を選びます。
export const resolveColumnGroupDropPlacement = (
  tree: ColumnGroupTree,
  item: ColumnGroupDragItem,
  entryKeys: readonly string[],
  slot: number,
  min: number,
  max: number,
  paneKeys: readonly string[] = entryKeys,
): ColumnGroupDropPlacement | null => {
  const rest = paneKeys.filter((key) => !item.keys.has(key));
  const restIndex = new Map(rest.map((key, index) => [key, index] as const));
  const ancestorsInPane = item.ancestors.filter((group) => group.leafKeys.some((key) => restIndex.has(key)));
  // 画面の slot の両隣(動かす列・合成列・別のペインの列を飛ばした列)の間で置ける位置。無ければ undefined。
  const placeAt = (at: number): string | null | undefined => {
    let low = -1;
    for (let index = at - 1; index >= 0; index -= 1) {
      const position = restIndex.get(entryKeys[index] ?? '');
      if (position !== undefined) {
        low = position;
        break;
      }
    }
    let high = rest.length;
    for (let index = at; index < entryKeys.length; index += 1) {
      const position = restIndex.get(entryKeys[index] ?? '');
      if (position !== undefined) {
        high = position;
        break;
      }
    }
    for (let position = high; position > low; position -= 1) {
      if (isDropPositionAllowed(tree, item, rest, position, ancestorsInPane)) {
        return rest[position] ?? null;
      }
    }
    return undefined;
  };
  const lower = Math.max(0, min);
  const upper = Math.min(entryKeys.length, max);
  const start = Math.min(Math.max(slot, lower), upper);
  for (let distance = 0; distance <= upper - lower; distance += 1) {
    const left = start - distance;
    if (left >= lower) {
      const anchorKey = placeAt(left);
      if (anchorKey !== undefined) return { slot: left, anchorKey };
    }
    const right = start + distance;
    if (distance > 0 && right <= upper) {
      const anchorKey = placeAt(right);
      if (anchorKey !== undefined) return { slot: right, anchorKey };
    }
  }
  return null;
};

// 何列かをまとめて target のペインへ動かした並び(全列の key。非表示の列も保つ)。動かす列は元の並びのまま、anchorKey
//   (target のペインの表示している列)の手前へ入れます(null = そのペインの末尾)。並びが変わらなければ null。
export const computeColumnBlockReorderedKeys = <T,>(
  columns: readonly GridColumn<T>[],
  movingKeys: ReadonlySet<string>,
  targetPane: ColumnPane,
  anchorKey: string | null,
): string[] | null => {
  const panes: Record<ColumnPane, string[]> = { left: [], center: [], right: [] };
  const moving: string[] = [];
  for (const column of columns) {
    if (movingKeys.has(column.key)) {
      moving.push(column.key);
    } else {
      panes[getColumnPane(column)].push(column.key);
    }
  }
  if (moving.length === 0) {
    return null;
  }
  const target = panes[targetPane];
  const anchorIndex = anchorKey === null ? -1 : target.indexOf(anchorKey);
  target.splice(anchorIndex < 0 ? target.length : anchorIndex, 0, ...moving);
  const next = [...panes.left, ...panes.center, ...panes.right];
  const samePane = columns.every((column) => !movingKeys.has(column.key) || getColumnPane(column) === targetPane);
  if (samePane && next.length === columns.length && next.every((key, index) => columns[index]?.key === key)) {
    return null;
  }
  return next;
};

// ── グループの幅(見出しの右端を引く)─────────────────────

// グループの幅を変えるときの中の列 1 つ(今の幅と min / max)。
export type ColumnResizeMember = {
  key: string;
  startWidth: number;
  minWidth: number;
  maxWidth: number;
};

const clampWidth = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

// 追加(1.6.0 / 列見出しの多段化): グループの幅を total から nextTotal へ変えるときの中の列の幅(今の幅の比。各列の min / max の中、
//   整数 px)。比で配った後の端数と min / max で押し返された分は、まだ動ける列へ順に配り直します(合計を nextTotal に近づける)。
export const resolveColumnGroupMemberWidths = (
  members: readonly ColumnResizeMember[],
  total: number,
  nextTotal: number,
): Record<string, number> => {
  const widths: Record<string, number> = {};
  const ratio = total > 0 ? nextTotal / total : 1;
  let sum = 0;
  for (const member of members) {
    const width = clampWidth(Math.round(member.startWidth * ratio), member.minWidth, member.maxWidth);
    widths[member.key] = width;
    sum += width;
  }
  let rest = Math.round(nextTotal) - sum;
  // 端数と押し返された分は、後ろの列から動ける分だけ配ります(2 周で足りる)。
  for (let pass = 0; pass < 2 && rest !== 0; pass += 1) {
    for (let index = members.length - 1; index >= 0 && rest !== 0; index -= 1) {
      const member = members[index];
      if (!member) continue;
      const current = widths[member.key] ?? 0;
      const next = clampWidth(current + rest, member.minWidth, member.maxWidth);
      rest -= next - current;
      widths[member.key] = next;
    }
  }
  return widths;
};

// グループの幅のドラッグを始める値(中の列の合計の幅と min / max、合計から中の列の幅を決める関数)。中の列が無ければ null。
export const createColumnGroupResize = (members: readonly ColumnResizeMember[]): ColumnGroupResizeStart | null => {
  const last = members[members.length - 1];
  if (last === undefined) {
    return null;
  }
  let startWidth = 0;
  let minWidth = 0;
  let maxWidth = 0;
  for (const member of members) {
    startWidth += member.startWidth;
    minWidth += member.minWidth;
    maxWidth += member.maxWidth;
  }
  return {
    columnKey: last.key,
    startWidth,
    minWidth,
    maxWidth,
    resolveWidths: (nextTotal) => resolveColumnGroupMemberWidths(members, startWidth, nextTotal),
  };
};

// ツールパネルの「列」タブで引いた列を、置ける位置(ペインの中の 0..件数)へ寄せる関数。列見出しのドラッグと同じ決まりです。
export const createColumnChooserDropClamp =
  <T,>(tree: ColumnGroupTree, columns: readonly GridColumn<T>[]) =>
  (columnKey: string, pane: ColumnPane, index: number): number => {
    const paneKeys = columns.filter((column) => getColumnPane(column) === pane).map((column) => column.key);
    return (
      resolveColumnGroupDropPlacement(tree, resolveColumnDragItem(tree, columnKey), paneKeys, index, 0, paneKeys.length)
        ?.slot ?? paneKeys.indexOf(columnKey)
    );
  };

// 追加(1.6.0 の実アプリの点検 G3-04): 列メニューで固定を外した列を、同じグループの中央の列の隣へ置きます(これまでは columns の
//   並びのまま = 固定のペインへ引いて入れた列は中央の先頭へ戻り、グループが分かれていた)。内側のグループから順に、中央に
//   同じグループの列があれば、定義の順で後ろにある列の前(無ければ前にある列の後ろ)へ。中央に同じグループの列が無ければ
//   columns のまま返します。
export const placeUnpinnedColumnInGroup = <C extends { key: string; pinned?: unknown }>(
  tree: ColumnGroupTree | null,
  columns: C[],
  columnKey: string,
): C[] => {
  const path = tree?.pathByColumn.get(columnKey);
  const moving = columns.find((column) => column.key === columnKey);
  if (!path || !moving || moving.pinned === 'left' || moving.pinned === 'right') {
    return columns;
  }
  const rest = columns.filter((column) => column !== moving);
  const centerIndex = new Map<string, number>();
  rest.forEach((column, index) => {
    if (column.pinned !== 'left' && column.pinned !== 'right') {
      centerIndex.set(column.key, index);
    }
  });
  for (let level = path.length - 1; level >= 0; level -= 1) {
    const leafKeys = path[level]?.leafKeys ?? [];
    const own = leafKeys.indexOf(columnKey);
    let insertAt = -1;
    for (let index = own + 1; index < leafKeys.length && insertAt < 0; index += 1) {
      insertAt = centerIndex.get(leafKeys[index] ?? '') ?? -1;
    }
    for (let index = own - 1; index >= 0 && insertAt < 0; index -= 1) {
      const found = centerIndex.get(leafKeys[index] ?? '');
      if (found !== undefined) insertAt = found + 1;
    }
    if (insertAt >= 0) {
      const next = rest.slice();
      next.splice(insertAt, 0, moving);
      return next.every((column, index) => column === columns[index]) ? columns : next;
    }
  }
  return columns;
};

// 追加(1.6.0 の実アプリの点検 G5-02): 列メニューの開閉の項目です。その列が入っている開閉できるグループを外側から順に並べ、
//   閉じているグループで止めます(外側が閉じている間は内側の開閉は効かないため)。キーボードだけでも開閉できるように
//   (列メニューは Alt+↓ で開く)。
export type ColumnMenuGroupToggle = { key: string; title: string; open: boolean };
export const resolveColumnMenuGroupToggles = (
  tree: ColumnGroupTree | null,
  closedKeys: ReadonlySet<string> | undefined,
  columnKey: string,
): ColumnMenuGroupToggle[] => {
  const toggles: ColumnMenuGroupToggle[] = [];
  for (const group of tree?.pathByColumn.get(columnKey) ?? []) {
    if (!group.collapsible) continue;
    const open = closedKeys?.has(group.key) !== true;
    toggles.push({ key: group.key, title: group.title, open });
    if (!open) break;
  }
  return toggles;
};

// 追加(1.6.0 の実アプリの点検 G2-03): 同じ名前の列を見分ける名前です(並べ替えとフィルターのパネル、フィルターを足す選択、
//   チップ、バーの並べ替えの文、フィルターのポップオーバーの見出しが使う)。同じ名前(title、無ければ key)の列があるときだけ、
//   見分けられるところまでグループの名前を内側から前に付けます(「Q1 › 差」。倉庫ごとに「Q1 › 差」まで同じなら
//   「東京 › Q1 › 差」)。グループに入っていない列は名前のまま。見分ける列が無ければ null。列見出しは変えません。
export const COLUMN_GROUP_PATH_SEPARATOR = ' › ';
export const resolveColumnGroupDistinctTitles = (
  tree: ColumnGroupTree | null,
  columns: readonly { key: string; title?: string | undefined }[],
): ReadonlyMap<string, string> | null => {
  if (!tree) {
    return null;
  }
  const keysByTitle = new Map<string, string[]>();
  for (const column of columns) {
    const title = column.title || column.key;
    const keys = keysByTitle.get(title);
    if (keys) keys.push(column.key);
    else keysByTitle.set(title, [column.key]);
  }
  let titles: Map<string, string> | null = null;
  for (const [title, keys] of keysByTitle) {
    if (keys.length < 2) continue;
    const paths = keys.map((key) => (tree.pathByColumn.get(key) ?? []).map((group) => group.title || group.key));
    const labelOf = (path: readonly string[], depth: number) =>
      [...path.slice(Math.max(0, path.length - depth)), title].join(COLUMN_GROUP_PATH_SEPARATOR);
    keys.forEach((key, index) => {
      const path = paths[index] ?? [];
      if (path.length === 0) return;
      let label = labelOf(path, path.length);
      for (let depth = 1; depth < path.length; depth += 1) {
        const candidate = labelOf(path, depth);
        if (!paths.some((other, otherIndex) => otherIndex !== index && labelOf(other, depth) === candidate)) {
          label = candidate;
          break;
        }
      }
      (titles ??= new Map()).set(key, label);
    });
  }
  return titles;
};