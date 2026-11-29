// 追加(1.6.0 / 列見出しの多段化): 列のグループの木の型と、段の見出しのセルを並べる処理です(描画とエクスポートで共有。木を作る処理・
//   開閉・列を動かす決まりは logic/columnGroups。エクスポートの機能がこのファイルだけを読むよう分けてあります)。
import type { GridColumnGroup } from '../model/gridTypes.unbound';

export type ColumnGroupNode = {
  key: string;
  title: string;
  // 0 = 一番上の段。
  level: number;
  parent: ColumnGroupNode | null;
  definition: GridColumnGroup;
  // このグループ(入れ子を含む)の列の key(定義の順)。
  leafKeys: readonly string[];
  collapsible: boolean;
  // collapsible.keep(書いていなければ null)。
  keepKeys: readonly string[] | null;
};

export type ColumnGroupTree = {
  // グループの段の数(1 以上)。
  depth: number;
  groups: ReadonlyMap<string, ColumnGroupNode>;
  // 列の key → 祖先のグループ(上の段から順。path[i].level === i)。グループに入らない列は持たない。
  pathByColumn: ReadonlyMap<string, readonly ColumnGroupNode[]>;
  // 開閉できるグループがあるか(GridState.closedColumnGroups を入れるか)。
  hasCollapsible: boolean;
};

// グループの幅のドラッグを始めるときの値(列の幅のドラッグの状態と同じ形。columnKey はグループの最後の列、startWidth / minWidth /
//   maxWidth は中の列の合計)。logic/columnGroups の createColumnGroupResize が作ります。
export type ColumnGroupResizeStart = {
  columnKey: string;
  startWidth: number;
  minWidth: number;
  maxWidth: number;
  resolveWidths: (nextTotal: number) => Record<string, number>;
};

// グループが開いているか(開閉できないグループはいつも開いている)。
export const isColumnGroupOpen = (group: ColumnGroupNode, closedKeys: ReadonlySet<string> | null | undefined): boolean =>
  !group.collapsible || !(closedKeys?.has(group.key) ?? false);

// 列見出しを上へ何段ぶん伸ばすか(グループの段の数 - 列の祖先の数。グループに入らない列・合成列は段の数ぶん)。
export const columnHeaderSpanRows = (tree: ColumnGroupTree | null, columnKey: string): number =>
  tree === null ? 0 : tree.depth - (tree.pathByColumn.get(columnKey)?.length ?? 0);

// ペインの列(entries の形だけ使う)。
export type ColumnGroupPaneEntry = {
  column: { key: string };
  logicalIndex: number;
  paneLocalStart: number;
  paneLocalSize: number;
};

// 見出しのグループのセル 1 つ(ペインの中で、続いている同じグループ)。
export type ColumnGroupCell = {
  // ペインの中で一意(グループの key + 最初の列の key)。
  id: string;
  group: ColumnGroupNode;
  level: number;
  // entries の中の位置(両端を含む)。
  startIndex: number;
  endIndex: number;
  // ペインの中の位置と幅(px。行番号の幅は含まない)。
  start: number;
  size: number;
  // 視覚順の列の位置(orderedColumns の index。aria-colindex と列の選択に使う)。
  firstColIndex: number;
  lastColIndex: number;
  columnKeys: readonly string[];
};

// ペインの列の並びから段ごとの見出しのセルを作ります(上の段から順、段の中は左から)。グループの途中に別の列(グループの外の列・
//   合成列)が挟まったときや固定の境目では分かれ、それぞれに名前が出ます。
export const resolveColumnGroupCells = (
  tree: ColumnGroupTree | null,
  entries: readonly ColumnGroupPaneEntry[],
): ColumnGroupCell[] => {
  if (tree === null || entries.length === 0) {
    return [];
  }
  const cells: ColumnGroupCell[] = [];
  for (let level = 0; level < tree.depth; level += 1) {
    let current: { group: ColumnGroupNode; startIndex: number; keys: string[] } | null = null;
    const flush = (endIndex: number) => {
      if (current === null) return;
      const first = entries[current.startIndex];
      const last = entries[endIndex];
      if (first && last) {
        cells.push({
          id: `${current.group.key}\u001f${first.column.key}`,
          group: current.group,
          level,
          startIndex: current.startIndex,
          endIndex,
          start: first.paneLocalStart,
          size: last.paneLocalStart + last.paneLocalSize - first.paneLocalStart,
          firstColIndex: first.logicalIndex,
          lastColIndex: last.logicalIndex,
          columnKeys: current.keys,
        });
      }
      current = null;
    };
    entries.forEach((entry, index) => {
      const group = tree.pathByColumn.get(entry.column.key)?.[level] ?? null;
      if (current !== null && current.group === group) {
        current.keys.push(entry.column.key);
        return;
      }
      flush(index - 1);
      if (group !== null) {
        current = { group, startIndex: index, keys: [entry.column.key] };
      }
    });
    flush(entries.length - 1);
  }
  return cells;
};

// ── エクスポート ───────────────────────────────────

export type ColumnGroupExportCell = { key: string; title: string; start: number; span: number };

// 出す列(並び)ごとのグループの段(上の段から。グループの無い所は入らない)。
export const buildColumnGroupExportRows = (
  tree: ColumnGroupTree | null,
  columnKeys: readonly string[],
): ColumnGroupExportCell[][] => {
  if (tree === null) {
    return [];
  }
  const entries: ColumnGroupPaneEntry[] = columnKeys.map((key, index) => ({
    column: { key },
    logicalIndex: index,
    paneLocalStart: index,
    paneLocalSize: 1,
  }));
  const rows: ColumnGroupExportCell[][] = Array.from({ length: tree.depth }, () => []);
  for (const cell of resolveColumnGroupCells(tree, entries)) {
    rows[cell.level]?.push({
      key: cell.group.key,
      title: cell.group.title,
      start: cell.startIndex,
      span: cell.endIndex - cell.startIndex + 1,
    });
  }
  return rows;
};