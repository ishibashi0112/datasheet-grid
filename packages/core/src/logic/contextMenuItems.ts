// 追加(1.18.0 / 右クリックの標準の項目): 標準の項目の並び・区切りの詰め方・キーの表示です(React 非依存)。
//   - 既定の並び(params.defaultItems): cut copy paste | insertRowAbove insertRowBelow deleteRows clearContents | note |
//     filterByValue sortAscending sortDescending | revertChanges(| は 'separator')。行番号ではメモ・絞り込み・並べ替えを出さない。
//     表として使えない項目は入れません(StandardContextMenuAvailability)。
//   - 区切りを詰める: 先頭と末尾の区切り・続いた区切りを 1 つにします(出さない項目のせいで残った区切り)。
//   - キーの表示: Windows / Linux は Ctrl+X、Mac は ⌘X。
import type { GridContextMenuItem, GridContextMenuItemName, GridContextMenuParams } from '../model/gridTypes.unbound';

// 表として使える標準の項目(項目を出すか)。この対象・今の状態で使えない項目は出したうえで押せない形にする(呼ぶ側)。
export type StandardContextMenuAvailability = {
  // 切り取り・貼り付け・内容を消す(読み取り専用でなく、書き込み口がある)。
  write: boolean;
  // 上に / 下に行を挿入(clientSide・onRowsChange と createRow がある・読み取り専用でない・行のグループ化とツリーデータでない)。
  insertRows: boolean;
  // 行を削除(clientSide・onRowsChange がある・読み取り専用でない・ツリーデータでない)。
  deleteRows: boolean;
  // メモ(画面で書けるメモの機能が効いている)。
  note: boolean;
  // この値で絞り込む(列フィルターが使える表)。
  filterByValue: boolean;
  // 並べ替え(enableSorting)。
  sort: boolean;
  // 変更を取り消す(変更の追跡が効いていて、読み取り専用でない)。
  revert: boolean;
};

const CELL_ORDER: readonly GridContextMenuItemName[] = [
  'cut',
  'copy',
  'paste',
  'separator',
  'insertRowAbove',
  'insertRowBelow',
  'deleteRows',
  'clearContents',
  'separator',
  'note',
  'separator',
  'filterByValue',
  'sortAscending',
  'sortDescending',
  'separator',
  'revertChanges',
];

const ROW_HEADER_ORDER: readonly GridContextMenuItemName[] = [
  'cut',
  'copy',
  'paste',
  'separator',
  'insertRowAbove',
  'insertRowBelow',
  'deleteRows',
  'clearContents',
  'separator',
  'revertChanges',
];

const isNameAvailable = (name: GridContextMenuItemName, availability: StandardContextMenuAvailability): boolean => {
  switch (name) {
    case 'cut':
    case 'paste':
    case 'clearContents':
      return availability.write;
    case 'copy':
    case 'separator':
      return true;
    case 'insertRowAbove':
    case 'insertRowBelow':
      return availability.insertRows;
    case 'deleteRows':
      return availability.deleteRows;
    case 'note':
      return availability.note;
    case 'filterByValue':
      return availability.filterByValue;
    case 'sortAscending':
    case 'sortDescending':
      return availability.sort;
    case 'revertChanges':
      return availability.revert;
    default:
      return false;
  }
};

const isSeparatorEntry = (entry: unknown): boolean =>
  entry === 'separator' ||
  (typeof entry === 'object' && entry !== null && (entry as { kind?: unknown }).kind === 'separator');

// 先頭と末尾の区切り・続いた区切りを詰めます(項目と名前の混ざった配列のまま)。
export const collapseContextMenuSeparators = <E,>(entries: readonly E[]): E[] => {
  const out: E[] = [];
  for (const entry of entries) {
    if (isSeparatorEntry(entry)) {
      if (out.length === 0 || isSeparatorEntry(out[out.length - 1])) {
        continue;
      }
    }
    out.push(entry);
  }
  while (out.length > 0 && isSeparatorEntry(out[out.length - 1])) {
    out.pop();
  }
  return out;
};

export const resolveDefaultContextMenuItems = (
  targetType: 'cell' | 'rowHeader',
  availability: StandardContextMenuAvailability,
): GridContextMenuItemName[] =>
  collapseContextMenuSeparators(
    (targetType === 'rowHeader' ? ROW_HEADER_ORDER : CELL_ORDER).filter((name) => isNameAvailable(name, availability)),
  );

// 名前の混ざった配列を項目の配列へ広げます(名前は expand が 0 個以上の項目にする)。名前が 1 つも無ければそのまま返します
//   (1.17 までと同じ。区切りも詰めない)。名前が 1 つでもあれば区切りを詰めます。
export const expandContextMenuEntries = <I extends { kind?: unknown }>(
  entries: readonly (I | GridContextMenuItemName)[],
  expand: (name: GridContextMenuItemName) => I[],
): I[] => {
  if (!entries.some((entry) => typeof entry === 'string')) {
    return entries as I[];
  }
  const out: I[] = [];
  for (const entry of entries) {
    if (typeof entry === 'string') {
      if (entry === 'separator') {
        out.push({ kind: 'separator', id: undefined } as unknown as I);
        continue;
      }
      out.push(...expand(entry));
      continue;
    }
    out.push(entry);
  }
  return collapseContextMenuSeparators(out);
};

// 項目が 1 つも無い(区切りと見出しだけ)か。空ならメニューを開かない(ブラウザの標準のメニューへ)。
export const hasActionableContextMenuItems = (items: readonly GridContextMenuItem[]): boolean =>
  items.some((item) => item.kind !== 'separator' && item.kind !== 'label');

// 追加(1.18.0): メニューを開くときの項目です(React 版・Solid 版のシェルが右クリックとキーボードの両方で使う)。開かない(ブラウザの
//   標準のメニューのまま)ときは null。
//   - getContextMenuItems があればその戻り値(名前は expand で項目へ広げる)。無くて enableContextMenu="standard" なら
//     params.defaultItems。
//   - 名前の無い配列は 1.17 までと同じ(空なら開かない。見出しや区切りだけでも開く)。名前があれば、広げた後に押せる項目が
//     1 つも無いときは開かない(標準の項目の機能が無い構成で名前だけを返したときなど)。
export const resolveContextMenuItemsToOpen = <T, I extends GridContextMenuItem = GridContextMenuItem>(
  params: GridContextMenuParams<T>,
  input: {
    getContextMenuItems?: ((params: GridContextMenuParams<T>) => readonly (I | GridContextMenuItemName)[] | null | undefined) | undefined;
    standard: boolean;
    expand?: ((name: GridContextMenuItemName) => I[]) | undefined;
  },
): I[] | null => {
  const entries = input.getContextMenuItems
    ? input.getContextMenuItems(params)
    : input.standard
      ? (params.defaultItems ?? [])
      : null;
  if (!entries || entries.length === 0) {
    return null;
  }
  const hasNames = entries.some((entry) => typeof entry === 'string');
  const items = expandContextMenuEntries<I>(entries, input.expand ?? (() => []));
  if (items.length === 0 || (hasNames && !hasActionableContextMenuItems(items))) {
    return null;
  }
  return items;
};

// キーの表示。Mac は ⌘ / ⇧(Windows / Linux は Ctrl+ / Shift+)。
export type ContextMenuShortcut = 'cut' | 'copy' | 'paste' | 'clear' | 'note';
export const formatContextMenuShortcut = (shortcut: ContextMenuShortcut, isMac: boolean): string => {
  switch (shortcut) {
    case 'cut':
      return isMac ? '⌘X' : 'Ctrl+X';
    case 'copy':
      return isMac ? '⌘C' : 'Ctrl+C';
    case 'paste':
      return isMac ? '⌘V' : 'Ctrl+V';
    case 'clear':
      return 'Delete';
    case 'note':
      return isMac ? '⇧F2' : 'Shift+F2';
  }
};

// Mac か(キーの表示に使う。⌘ のキーで動く端末)。
export const isMacPlatform = (): boolean => {
  if (typeof navigator === 'undefined') {
    return false;
  }
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  const platform = nav.userAgentData?.platform ?? nav.platform ?? '';
  return /mac|iphone|ipad|ipod/i.test(platform);
};