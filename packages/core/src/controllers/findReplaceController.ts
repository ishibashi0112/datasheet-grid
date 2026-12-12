// 追加(1.12.0 / 検索と置換): 検索バーの置換の段(置換後の文字・選んだ範囲だけ・置換 / すべて置換)の状態と書き込みを持つ
//   コントローラです(React 非依存。機能 findReplace だけが作る)。
//   - 探す文字・ヒット・カレントは検索のコントローラ(findController)のまま。置換はカレントのヒットのセル、またはすべての
//     行を調べて、logic/findReplace の決まり(文字の列と選択の列だけ・書けないセルと入力の検査で断られる値は飛ばす)で書きます。
//   - 書き込みは 1 回の commitRows(シェルが履歴付きの onRowsChange へ渡す = 元に戻すが 1 回・変更の追跡の印も付く)。
//   - すべて置換は検索の上限(MAX_FIND_MATCHES)に関係なくすべての行を時間で分けて調べ、その間は running = true。調べている間に
//     行が変わったら、新しい行で調べ直します。
//   - 「選んだ範囲だけ」は入れたときの選択の範囲(表のビューの行 × colIndex)。シェルは snapshot.scope を検索の args.scope へ
//     渡します(件数・印・↑↓ も範囲の中だけ = Excel と同じ)。表の見え方(並び・絞り込み・グループの開閉・列)が変わったら外します。
//     変更(1.12.0 のレビュー): 範囲の行は入れたときの行のキーで覚え、行が変わるたびに今のビューの行へ決め直します(置換した行が
//     絞り込みから外れて下の行が詰まっても、範囲の外の行を範囲に入れない)。
import type { GridRowKey } from '../model/gridTypes.core';
import type { GridColumn, GridSelection, RowModel, SpreadsheetGridProps } from '../model/gridTypes.unbound';
import { getCellValue, isCellEditable, resolveCanEditCellContext } from '../utils/permissions';
import type { FindController, FindScope } from './findController';
import { isInFindScope } from './findController';
import { runChunked } from '../logic/chunkedLoop';
import { findRangesInCell, isFindableColumn, resolveFindCellText } from '../logic/find';
import {
  applyFindReplaceWrites,
  resolveCellReplacement,
  type CellReplacement,
  type FindReplaceSkipReason,
  type FindReplaceWrite,
} from '../logic/findReplace';
import { isSyntheticColumnKey } from '../logic/detailRow';
import { createValueStore } from '../logic/valueStore';
import type { ValidationLocaleText } from '../logic/validation';

export type FindReplaceResult = { replaced: number; skipped: number };

// バーに出す知らせ: 置換の結果 / 今のセルを飛ばした(理由)/ 「選んだ範囲だけ」に範囲が要る。
export type FindReplaceNotice =
  | { kind: 'result'; replaced: number; skipped: number }
  // message は入力の検査で断られたときの検査のメッセージ(1.12.0 の実アプリの点検 RC1-06)。
  | { kind: 'cellSkipped'; reason: FindReplaceSkipReason; message?: string | undefined }
  | { kind: 'scopeNeedsRange' }
  // 追加(1.12.0 のレビュー): すべて置換の間に表が変わり続けたのでやめた(書いていない)。
  | { kind: 'interrupted' };

export type FindReplaceSnapshot = {
  // 置換の段を開いているか(Ctrl+H / ▸ / openFind({ replace: true }))。
  expanded: boolean;
  replacement: string;
  scope: FindScope | null;
  // すべて置換の途中か(ボタンを止める)。
  running: boolean;
  notice: FindReplaceNotice | null;
  // 知らせを出すたびに増える番号(同じ文の知らせを続けて出しても読み上げに届くよう、バーは番号ごとに文の要素を作り直す。
  //   1.12.0 の実アプリの点検 RC4-07)。
  noticeId: number;
};

export type FindReplaceArgs<T> = {
  // 置換が使えるか(prop の replace・機能・clientSide・読み取り専用でない)。false なら置換の段は出さず、操作は何もしない。
  enabled: boolean;
  find: FindController<T>;
  rows: readonly T[];
  // 検索と同じ行モデル(ツリーデータは全部開いた行モデル)と列(視覚順。colIndex はこの配列の index)。
  rowModel: RowModel<T>;
  columns: readonly GridColumn<T>[];
  caseSensitive: boolean;
  conditionalFormat?: boolean | undefined;
  multiSelectSeparator?: string | undefined;
  validationTexts?: ValidationLocaleText | undefined;
  // 行モデルの行 → 表のビューの行(ツリーデータ。省略は同じ)。範囲の判定に使う。
  toViewRow?: ((rowIndex: number) => number) | undefined;
  // 追加(1.16.0 の実アプリの点検 CS1-05): 結合に隠れたセルか(検索と同じ判定)。すべて置換は隠れたセルを数えず書きません(結合の
  //   左上の書き込みが結合のすべての行へ写る = 結合を 1 つと数える。検索の件数とそろえる)。
  isHiddenCell?: ((rowIndex: number, colIndex: number) => boolean) | undefined;
  // 書いてよいセルか(貼り付けと同じ = グリッドの readOnly・列・canEditCell)。
  readOnly: boolean;
  canEditCell: SpreadsheetGridProps<T>['canEditCell'];
  commitRows: (nextRows: T[]) => void;
  // 今の選択(イベントの時点の値。「選んだ範囲だけ」を入れたときに読む)と表のビューの行の数。
  getSelection: () => GridSelection;
  // 追加(1.19.0 / 複数の範囲): 今のすべての範囲(足した順。最後が getSelection())。2 つ以上なら「選んだ範囲だけ」はすべての範囲。
  getSelectionRanges?: (() => readonly NonNullable<GridSelection>[]) | undefined;
  viewRowCount: number;
  // 表の見え方(並び・絞り込み・グループの開閉・列)。どれかが変わったら範囲を外します(Object.is で比べる)。行の数は入れない
  //   (範囲の行は行のキーで追う)。
  viewSignature: readonly unknown[];
};

export type FindReplaceController<T> = {
  update: (args: FindReplaceArgs<T>) => void;
  // 検索バーを開きます(withReplace = true で置換の段も開く。false は閉じていた検索バーを閉じた形で開く)。
  open: (withReplace: boolean, query?: string) => void;
  setExpanded: (expanded: boolean) => void;
  setReplacement: (text: string) => void;
  // 「選んだ範囲だけ」。入れるときに 2 つ以上のセルの選択が無ければ入れず、知らせ(scopeNeedsRange)を出して false。
  setScopeEnabled: (enabled: boolean) => boolean;
  // カレントのヒットのセルを置換して、そのセルより後ろのヒットへ。text を渡すと置換後の文字をそれにする。
  replaceCurrent: (text?: string) => FindReplaceResult;
  // すべての行を調べて置換します(時間で分ける)。
  replaceAll: (text?: string) => Promise<FindReplaceResult>;
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => FindReplaceSnapshot;
  dispose: () => void;
};

const NO_RESULT: FindReplaceResult = { replaced: 0, skipped: 0 };

// 今の選択 → 「選んだ範囲だけ」の範囲(表のビューの行 × colIndex)。行の選択は全部の列、列の選択は全部の行。
export const resolveFindScopeFromSelection = (
  selection: GridSelection,
  viewRowCount: number,
  columnCount: number,
): FindScope | null => {
  if (selection === null || viewRowCount <= 0 || columnCount <= 0) {
    return null;
  }
  if (selection.type === 'row') {
    return {
      startRow: Math.max(0, Math.min(selection.startRow, selection.endRow)),
      endRow: Math.min(viewRowCount - 1, Math.max(selection.startRow, selection.endRow)),
      startCol: 0,
      endCol: columnCount - 1,
    };
  }
  if (selection.type === 'col') {
    return {
      startRow: 0,
      endRow: viewRowCount - 1,
      startCol: Math.max(0, Math.min(selection.startCol, selection.endCol)),
      endCol: Math.min(columnCount - 1, Math.max(selection.startCol, selection.endCol)),
    };
  }
  const { start, end } = selection.range;
  return {
    startRow: Math.max(0, Math.min(start.row, end.row)),
    endRow: Math.min(viewRowCount - 1, Math.max(start.row, end.row)),
    startCol: Math.max(0, Math.min(start.col, end.col)),
    endCol: Math.min(columnCount - 1, Math.max(start.col, end.col)),
  };
};

// 置換で書いてよいセルか(貼り付けと同じ = グリッドの readOnly・列・canEditCell)。rowIndex は検索の行モデルの行で、canEditCell
//   へは表のビューの行を渡します(ツリーデータで閉じた中の行は検索の行モデルの行のまま)。
const isReplaceableCell = <T,>(current: FindReplaceArgs<T>, rowIndex: number, colIndex: number, row: T, column: GridColumn<T>): boolean => {
  const viewRow = current.toViewRow ? current.toViewRow(rowIndex) : rowIndex;
  return isCellEditable(
    current,
    viewRow >= 0 ? viewRow : rowIndex,
    colIndex,
    row,
    column,
    current.canEditCell ? resolveCanEditCellContext(current.rowModel, rowIndex) : undefined,
  );
};

// 「選んだ範囲だけ」の 1 つの範囲の行のキーと列。
type ScopeAnchorPart = { rowKeys: ReadonlySet<GridRowKey>; startCol: number; endCol: number };

const isSameSignature = (a: readonly unknown[], b: readonly unknown[]): boolean =>
  a.length === b.length && a.every((value, index) => Object.is(value, b[index]));

export const createFindReplaceController = <T,>(): FindReplaceController<T> => {
  let args: FindReplaceArgs<T> | null = null;
  let generation = 0;
  let unsubscribeFind: (() => void) | null = null;
  let subscribedFind: FindController<T> | null = null;
  let lastFindQuery = '';
  let lastFindOpen = false;
  // 「選んだ範囲だけ」の行のキーと列(入れたときの選択)。範囲(snapshot.scope)はこれと今の行モデルから決めます。
  // 変更(1.19.0 / 複数の範囲): 範囲ごと(足した範囲があれば 2 つ以上)。keyParts は行のキー → その行のある範囲の番号。
  let anchor: readonly ScopeAnchorPart[] | null = null;
  let keyParts: Map<GridRowKey, number[]> | null = null;
  let anchorRowModel: RowModel<unknown> | null = null;
  let anchorToViewRow: ((rowIndex: number) => number) | undefined;
  // 置換 1 件で最後に渡した行と、そのときの rows。親が描き直す前に次の置換が来たら(同じ処理の中で続けて呼ばれた)、渡した行の
  //   上に書きます(前の置換を消さない。history の pendingRows / editController の keyedWrite と同じ考え方)。書いたセル(行の
  //   キーと列)は探し直しが済むまで覚えておき、カレントがまだそのセルなら次へ進めてから置換します。
  // 追加(1.12.0 の実アプリの点検 RC4-03 / RC1-03): 検索バーを開いた・探す文字を変えた時点で 2 つ以上のセルを選んでいたら、その
  //   範囲(表のビューの行 × 列)と見え方。範囲を選んで Ctrl+H → 打つ、の順だと、打った時点で最初の当たりへ移って選択が 1 セルに
  //   なるので、「選んだ範囲だけ」を入れるときに今の選択がその当たりのセルならこの範囲を使います(Excel と同じ順で使える)。
  // 変更(1.19.0 / 複数の範囲): 範囲が 2 つ以上なら、すべての範囲を覚えます。
  let rangeBeforeFind: { rects: readonly FindScope[]; signature: readonly unknown[] } | null = null;
  let lastWrite: {
    from: readonly unknown[];
    rows: readonly unknown[];
    rowKey: GridRowKey;
    columnKey: string;
    matches: readonly unknown[];
  } | null = null;
  const store = createValueStore<FindReplaceSnapshot>({
    expanded: false,
    replacement: '',
    scope: null,
    running: false,
    notice: null,
    noticeId: 0,
  });
  const patch = (next: Partial<FindReplaceSnapshot>) => {
    const s = store.getSnapshot();
    store.setSnapshot({ ...s, ...next, noticeId: next.notice ? s.noticeId + 1 : s.noticeId });
  };

  // 追加(1.19.0 / 複数の範囲): 今のすべての範囲の矩形(範囲が 1 つ以下なら空)。
  const resolveSelectionRangeScopes = (current: FindReplaceArgs<T>): FindScope[] => {
    const ranges = current.getSelectionRanges?.() ?? [];
    return ranges.length > 1
      ? ranges.flatMap((range) => resolveFindScopeFromSelection(range, current.viewRowCount, current.columns.length) ?? [])
      : [];
  };

  // 検索を閉じたら範囲と知らせを外し、探す文字を変えたら知らせを外します。
  const rememberRange = () => {
    const current = args;
    if (!current?.enabled) {
      return;
    }
    const rects = resolveSelectionRangeScopes(current);
    if (rects.length > 1) {
      rangeBeforeFind = { rects, signature: current.viewSignature };
      return;
    }
    const rect = resolveFindScopeFromSelection(current.getSelection(), current.viewRowCount, current.columns.length);
    if (rect !== null && (rect.endRow - rect.startRow + 1) * (rect.endCol - rect.startCol + 1) >= 2) {
      rangeBeforeFind = { rects: [rect], signature: current.viewSignature };
    }
  };
  // 今の選択が検索のカレントのセル(当たりへ移って選択が 1 セルになった)か。
  const isSelectionAtCurrentMatch = (current: FindReplaceArgs<T>): boolean => {
    const selection = current.getSelection();
    const findSnapshot = current.find.getSnapshot();
    const match = findSnapshot.currentIndex === null ? undefined : findSnapshot.matches[findSnapshot.currentIndex];
    if (!match) {
      return false;
    }
    const viewRow = current.toViewRow ? current.toViewRow(match.rowIndex) : match.rowIndex;
    if (selection === null) {
      return true;
    }
    if (selection.type !== 'cell') {
      return false;
    }
    const { start, end } = selection.range;
    return start.row === end.row && start.col === end.col && start.row === viewRow && start.col === match.colIndex;
  };

  const onFindChange = () => {
    const find = args?.find;
    if (!find) {
      return;
    }
    const s = find.getSnapshot();
    if (lastWrite !== null && s.matches !== lastWrite.matches) {
      lastWrite = null;
    }
    if (lastFindOpen && !s.open) {
      generation += 1;
      anchor = null;
      lastWrite = null;
      rangeBeforeFind = null;
      patch({ scope: null, notice: null, running: false });
    } else {
      if ((s.open && !lastFindOpen) || s.query !== lastFindQuery) {
        rememberRange();
      }
      if (s.query !== lastFindQuery && store.getSnapshot().notice !== null) {
        patch({ notice: null });
      }
    }
    lastFindOpen = s.open;
    lastFindQuery = s.query;
  };

  // 1 つのセルの置換(当たりが無い・対象外のセルは null)。
  const decideAt = (
    current: FindReplaceArgs<T>,
    query: string,
    replacement: string,
    rowIndex: number,
    colIndex: number,
  ): { replacement: CellReplacement; row: T; column: GridColumn<T> } | null => {
    const { rowModel, columns, caseSensitive, multiSelectSeparator: separator } = current;
    const newRow = rowModel.newRow;
    if (newRow !== undefined && rowIndex >= newRow.index) {
      return null;
    }
    const row = rowModel.getRow(rowIndex);
    const column = columns[colIndex];
    const conditionalFormatShown = current.conditionalFormat !== false;
    if (row === undefined || !column || isSyntheticColumnKey(column.key) || !isFindableColumn(column, conditionalFormatShown, row)) {
      return null;
    }
    const treeAggregates = rowModel.getTreeRow?.(rowIndex)?.aggregates;
    if (treeAggregates !== undefined && column.key in treeAggregates) {
      return null;
    }
    const text = resolveFindCellText(
      column,
      row,
      !conditionalFormatShown || column.conditionalFormat?.chips === undefined
        ? undefined
        : {
            rowIndex,
            sourceRowIndex: rowModel.getSourceIndex(rowIndex) ?? rowIndex,
            rowKey: rowModel.getRowKey(rowIndex) ?? rowIndex,
            colIndex,
          },
      separator,
    );
    const ranges = findRangesInCell(column, row, text, query, caseSensitive, separator);
    const decided = resolveCellReplacement({
      column,
      row,
      text,
      ranges,
      replacement,
      editable: ranges.length > 0 && isReplaceableCell(current, rowIndex, colIndex, row, column),
      separator,
      validationTexts: current.validationTexts,
    });
    if (decided === null) {
      return null;
    }
    // 変更(1.12.0 の実アプリの点検 RC4-06): 置き換えても値が変わらない(選択の列で同じ候補になる・大文字と小文字だけ違う文字を
    //   同じ文字にする など)ときは書かずに飛ばします(「n 件を置換しました」と出して何も書かなかった)。当たりは残ります。
    if (decided.action === 'write' && Object.is(getCellValue(row, column), decided.value)) {
      return { replacement: { action: 'skip', reason: 'unchanged', count: decided.count }, row, column };
    }
    return { replacement: decided, row, column };
  };

  const activeQuery = (): string | null => {
    const s = args?.find.getSnapshot();
    return s && s.open && s.query.length > 0 ? s.query : null;
  };

  const takeReplacement = (text: string | undefined): string => {
    if (text !== undefined && text !== store.getSnapshot().replacement) {
      patch({ replacement: text });
    }
    return store.getSnapshot().replacement;
  };

  const inScope = (current: FindReplaceArgs<T>, scope: FindScope | null, rowIndex: number, colIndex: number): boolean =>
    scope === null || isInFindScope(scope, current.toViewRow ? current.toViewRow(rowIndex) : rowIndex, colIndex);

  // 覚えた行のキーが今いる表のビューの行(続いていなければ rows に集まり)。1 行も見えていなければ空の範囲
  //   (置換した行が絞り込みから外れて範囲の行が無くなっても、範囲を外して表全体へ広げない。1.12.0 の実アプリの点検 RC3-09)。
  // 変更(1.19.0 / 複数の範囲): 範囲ごとに決め(行は 1 回だけ読む)、2 つ以上なら囲む長方形 + parts。
  const deriveScope = (current: FindReplaceArgs<T>): FindScope | null => {
    if (anchor === null) {
      return null;
    }
    const parts = anchor;
    const { rowModel, toViewRow } = current;
    const rowCount = rowModel.newRow !== undefined ? rowModel.newRow.index : rowModel.getRowCount();
    const found = parts.map(() => ({ rows: new Set<number>(), startRow: Number.POSITIVE_INFINITY, endRow: -1 }));
    for (let rowIndex = 0; rowIndex < rowCount; rowIndex += 1) {
      const key = rowModel.getRowKey(rowIndex);
      const indexes = keyParts !== null ? keyParts.get(key) : parts[0].rowKeys.has(key) ? [0] : undefined;
      if (indexes === undefined) {
        continue;
      }
      const viewRow = toViewRow ? toViewRow(rowIndex) : rowIndex;
      if (viewRow < 0) {
        continue;
      }
      for (const index of indexes) {
        const part = found[index];
        part.rows.add(viewRow);
        part.startRow = Math.min(part.startRow, viewRow);
        part.endRow = Math.max(part.endRow, viewRow);
      }
    }
    const scopes = parts.map((part, index): FindScope => {
      const { rows, startRow, endRow } = found[index];
      if (endRow < 0) {
        return { startRow: 0, endRow: -1, startCol: part.startCol, endCol: part.endCol, rows };
      }
      return {
        startRow,
        endRow,
        startCol: part.startCol,
        endCol: part.endCol,
        rows: rows.size === endRow - startRow + 1 ? undefined : rows,
      };
    });
    if (scopes.length === 1) {
      return scopes[0];
    }
    const live = scopes.filter((scope) => scope.endRow >= 0);
    return {
      startRow: live.length === 0 ? 0 : Math.min(...live.map((scope) => scope.startRow)),
      endRow: live.length === 0 ? -1 : Math.max(...live.map((scope) => scope.endRow)),
      startCol: Math.min(...scopes.map((scope) => scope.startCol)),
      endCol: Math.max(...scopes.map((scope) => scope.endCol)),
      parts: scopes,
    };
  };
  // 範囲の行が前と同じ行のままか(続いた範囲で、外枠の行がすべて覚えた行のキー)。大きな表で編集のたびに全部の行を調べない。
  const isScopeStillAt = (current: FindReplaceArgs<T>, scope: FindScope | null): boolean => {
    if (anchor === null || anchor.length !== 1 || scope === null || scope.rows !== undefined || current.toViewRow !== undefined) {
      return false;
    }
    const part = anchor[0];
    if (scope.endRow - scope.startRow + 1 !== part.rowKeys.size) {
      return false;
    }
    const { rowModel } = current;
    const rowCount = rowModel.newRow !== undefined ? rowModel.newRow.index : rowModel.getRowCount();
    if (scope.endRow >= rowCount) {
      return false;
    }
    for (let rowIndex = scope.startRow; rowIndex <= scope.endRow; rowIndex += 1) {
      if (!part.rowKeys.has(rowModel.getRowKey(rowIndex))) {
        return false;
      }
    }
    return true;
  };
  const isSameScope = (a: FindScope | null, b: FindScope | null): boolean => {
    if (a === null || b === null) {
      return a === b;
    }
    if (a.startRow !== b.startRow || a.endRow !== b.endRow || a.startCol !== b.startCol || a.endCol !== b.endCol) {
      return false;
    }
    if (a.parts !== undefined || b.parts !== undefined) {
      return (
        a.parts !== undefined &&
        b.parts !== undefined &&
        a.parts.length === b.parts.length &&
        a.parts.every((part, index) => isSameScope(part, b.parts?.[index] ?? null))
      );
    }
    if (a.rows === undefined || b.rows === undefined) {
      return a.rows === b.rows;
    }
    return a.rows.size === b.rows.size && [...a.rows].every((row) => b.rows?.has(row) === true);
  };
  const clearScope = () => {
    anchor = null;
    keyParts = null;
    anchorRowModel = null;
    anchorToViewRow = undefined;
  };

  // 範囲(表のビューの行 × 列)の行のキーを覚えて「選んだ範囲だけ」を入れます(ツリーデータは検索の行モデル = 全部開いた木の行を、
  //   表のビューの行へ写して選ぶ)。
  const enableScope = (current: FindReplaceArgs<T>, rects: readonly FindScope[]): boolean => {
    const { rowModel, toViewRow } = current;
    const rowCount = rowModel.newRow !== undefined ? rowModel.newRow.index : rowModel.getRowCount();
    const parts = rects.map((rect): ScopeAnchorPart => {
      const rowKeys = new Set<GridRowKey>();
      if (toViewRow) {
        for (let rowIndex = 0; rowIndex < rowCount; rowIndex += 1) {
          const viewRow = toViewRow(rowIndex);
          if (viewRow >= rect.startRow && viewRow <= rect.endRow) {
            rowKeys.add(rowModel.getRowKey(rowIndex));
          }
        }
      } else {
        for (let rowIndex = rect.startRow; rowIndex <= Math.min(rect.endRow, rowCount - 1); rowIndex += 1) {
          rowKeys.add(rowModel.getRowKey(rowIndex));
        }
      }
      return { rowKeys, startCol: rect.startCol, endCol: rect.endCol };
    });
    anchor = parts;
    keyParts = null;
    if (parts.length > 1) {
      keyParts = new Map();
      parts.forEach((part, index) => {
        for (const key of part.rowKeys) {
          const list = keyParts?.get(key);
          if (list) {
            list.push(index);
          } else {
            keyParts?.set(key, [index]);
          }
        }
      });
    }
    anchorRowModel = rowModel as RowModel<unknown>;
    anchorToViewRow = toViewRow;
    const scope = deriveScope(current);
    if (scope === null) {
      clearScope();
      patch({ notice: { kind: 'scopeNeedsRange' } });
      return false;
    }
    // 探し直した後に範囲の中の今の当たりへ移ります(アクティブセルが範囲の外に残っていた。RC6-03)。
    current.find.navigateAfterRescan();
    patch({ scope, notice: null });
    return true;
  };

  return {
    update: (next) => {
      const previous = args;
      args = next;
      if (subscribedFind !== next.find) {
        unsubscribeFind?.();
        subscribedFind = next.find;
        const s = next.find.getSnapshot();
        lastFindOpen = s.open;
        lastFindQuery = s.query;
        unsubscribeFind = next.find.subscribe(onFindChange);
      }
      const s = store.getSnapshot();
      if (!next.enabled) {
        clearScope();
        lastWrite = null;
        if (s.expanded || s.scope !== null || s.running || s.notice !== null) {
          generation += 1;
          patch({ expanded: false, scope: null, running: false, notice: null });
        }
        return;
      }
      if (anchor === null) {
        return;
      }
      if (previous !== null && !isSameSignature(previous.viewSignature, next.viewSignature)) {
        clearScope();
        patch({ scope: null });
        return;
      }
      // 行が変わったら(置換・編集・外からの差し替え・ツリーの開閉)、覚えた行のキーから範囲を決め直します。
      if (next.rowModel !== anchorRowModel || next.toViewRow !== anchorToViewRow) {
        anchorRowModel = next.rowModel as RowModel<unknown>;
        anchorToViewRow = next.toViewRow;
        if (isScopeStillAt(next, s.scope)) {
          return;
        }
        const scope = deriveScope(next);
        if (scope === null) {
          clearScope();
        }
        if (!isSameScope(scope, s.scope)) {
          patch({ scope });
        }
      }
    },
    open: (withReplace, query) => {
      const current = args;
      if (!current) {
        return;
      }
      const wasOpen = current.find.getSnapshot().open;
      if (wasOpen) {
        rememberRange();
      }
      if (current.enabled) {
        if (withReplace) {
          patch({ expanded: true });
        } else if (!wasOpen) {
          patch({ expanded: false });
        }
      }
      current.find.open(query);
    },
    setExpanded: (expanded) => {
      if (!args?.enabled || store.getSnapshot().expanded === expanded) {
        return;
      }
      // 置換の段を閉じたら範囲も外します(範囲の印は置換の段の中にあるため)。
      if (!expanded) {
        clearScope();
      }
      patch(expanded ? { expanded } : { expanded, scope: null, notice: null });
    },
    setReplacement: (text) => {
      const s = store.getSnapshot();
      if (text === s.replacement) {
        return;
      }
      patch({ replacement: text, notice: null });
    },
    setScopeEnabled: (enabled) => {
      const current = args;
      if (!current?.enabled) {
        return false;
      }
      if (!enabled) {
        clearScope();
        if (store.getSnapshot().scope !== null) {
          current.find.navigateAfterRescan();
        }
        patch({ scope: null, notice: null });
        return true;
      }
      // 追加(1.19.0 / 複数の範囲): 範囲が 2 つ以上なら、すべての範囲(範囲ごとに行のキーを覚える)。
      const rects = resolveSelectionRangeScopes(current);
      if (rects.length > 1) {
        return enableScope(current, rects);
      }
      const rect = resolveFindScopeFromSelection(current.getSelection(), current.viewRowCount, current.columns.length);
      const cellCount = (scope: FindScope | null) =>
        scope === null ? 0 : (scope.endRow - scope.startRow + 1) * (scope.endCol - scope.startCol + 1);
      if (
        cellCount(rect) < 2 &&
        rangeBeforeFind !== null &&
        isSameSignature(rangeBeforeFind.signature, current.viewSignature) &&
        isSelectionAtCurrentMatch(current)
      ) {
        return enableScope(current, rangeBeforeFind.rects);
      }
      if (rect === null || cellCount(rect) < 2) {
        patch({ notice: { kind: 'scopeNeedsRange' } });
        return false;
      }
      return enableScope(current, [rect]);
    },
    replaceCurrent: (text) => {
      const current = args;
      const replacement = takeReplacement(text);
      const query = activeQuery();
      if (!current?.enabled || query === null || store.getSnapshot().running) {
        return NO_RESULT;
      }
      // 前の置換の書き込みを親がまだ描いていない(同じ処理の中で続けて呼ばれた)ときは、渡した行の上に書きます。
      const pending = lastWrite !== null && current.rows === lastWrite.from ? lastWrite : null;
      const baseRows = (pending?.rows ?? current.rows) as readonly T[];
      let findSnapshot = current.find.getSnapshot();
      let match = findSnapshot.currentIndex === null ? undefined : findSnapshot.matches[findSnapshot.currentIndex];
      // 探し直しがまだ済まず、カレントが前に置換したセルのままなら、次へ進めてから置換します(同じセルを 2 回置換しない)。
      if (
        match &&
        pending !== null &&
        match.columnKey === pending.columnKey &&
        current.rowModel.getRowKey(match.rowIndex) === pending.rowKey
      ) {
        current.find.continueAfter(match.rowIndex, match.colIndex, false);
        findSnapshot = current.find.getSnapshot();
        match = findSnapshot.currentIndex === null ? undefined : findSnapshot.matches[findSnapshot.currentIndex];
        if (match && match.columnKey === pending.columnKey && current.rowModel.getRowKey(match.rowIndex) === pending.rowKey) {
          return NO_RESULT;
        }
      }
      if (!match) {
        // 当たりが無いのに押した(止まったボタン・ハンドル)ときは「置換するものがありません」(前の知らせを残さない。RC3-13)。
        if (findSnapshot.matches.length === 0 && !findSnapshot.scanning) {
          patch({ notice: { kind: 'result', replaced: 0, skipped: 0 } });
        }
        return NO_RESULT;
      }
      const decided = decideAt(current, query, replacement, match.rowIndex, match.colIndex);
      if (decided === null) {
        current.find.continueAfter(match.rowIndex, match.colIndex, false);
        return NO_RESULT;
      }
      const result = decided.replacement;
      if (result.action === 'skip') {
        patch({ notice: { kind: 'cellSkipped', reason: result.reason, message: result.message } });
        current.find.continueAfter(match.rowIndex, match.colIndex, false);
        return { replaced: 0, skipped: result.count };
      }
      const sourceIndex = current.rowModel.getSourceIndex(match.rowIndex);
      if (sourceIndex === undefined) {
        return NO_RESULT;
      }
      patch({ notice: { kind: 'result', replaced: result.count, skipped: 0 } });
      const nextRows = applyFindReplaceWrites(baseRows, [{ sourceIndex, column: decided.column, value: result.value }]);
      // 値が変わらない置換(大文字と小文字だけ違う文字を同じ文字へ など)は書かず、すぐ次へ移ります(行が変わらないので探し直さない)。
      if (nextRows === baseRows) {
        current.find.continueAfter(match.rowIndex, match.colIndex, false);
      } else {
        current.find.continueAfter(match.rowIndex, match.colIndex, true);
        lastWrite = {
          from: current.rows,
          rows: nextRows,
          rowKey: current.rowModel.getRowKey(match.rowIndex),
          columnKey: match.columnKey,
          matches: findSnapshot.matches,
        };
        current.commitRows(nextRows);
      }
      return { replaced: result.count, skipped: 0 };
    },
    replaceAll: async (text) => {
      const replacement = takeReplacement(text);
      const query = activeQuery();
      if (!args?.enabled || query === null || store.getSnapshot().running) {
        return NO_RESULT;
      }
      generation += 1;
      const myGeneration = generation;
      // 変更(1.12.0 のレビュー): 「選んだ範囲だけ」は始めたときの範囲で調べます。途中で範囲が外れたら(見え方が変わった)やめます
      //   (調べ直しで範囲が null になると表全体を置換していた)。範囲の行は行のキーで追うので、行が変わっても同じ範囲のまま。
      const anchorAtStart = anchor;
      const scopeLost = () => anchorAtStart !== anchor;
      patch({ running: true, notice: null });
      // 調べている間に行が変わったら、新しい行で調べ直します(古い行へ書いた値で、その間の変更を消さないため)。
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const current = args;
        if (!current?.enabled || generation !== myGeneration) {
          return NO_RESULT;
        }
        if (scopeLost()) {
          patch({ running: false });
          return NO_RESULT;
        }
        const startRows = current.rows;
        const scope = store.getSnapshot().scope;
        const writes: FindReplaceWrite<T>[] = [];
        let replaced = 0;
        let skipped = 0;
        const columnCount = current.columns.length;
        const completed = await runChunked(
          current.rowModel.getRowCount(),
          (rowIndex) => {
            for (let colIndex = 0; colIndex < columnCount; colIndex += 1) {
              if (!inScope(current, scope, rowIndex, colIndex) || current.isHiddenCell?.(rowIndex, colIndex) === true) {
                continue;
              }
              const decided = decideAt(current, query, replacement, rowIndex, colIndex);
              if (decided === null) {
                continue;
              }
              const result = decided.replacement;
              if (result.action === 'skip') {
                skipped += result.count;
                continue;
              }
              const sourceIndex = current.rowModel.getSourceIndex(rowIndex);
              if (sourceIndex === undefined) {
                continue;
              }
              replaced += result.count;
              writes.push({ sourceIndex, column: decided.column, value: result.value });
            }
          },
          { isCancelled: () => generation !== myGeneration || scopeLost() },
        );
        if (generation !== myGeneration) {
          return NO_RESULT;
        }
        if (!completed || scopeLost()) {
          patch({ running: false });
          return NO_RESULT;
        }
        if (args !== null && args.rows !== startRows) {
          continue;
        }
        patch({ running: false, notice: { kind: 'result', replaced, skipped } });
        const nextRows = applyFindReplaceWrites(startRows, writes);
        if (nextRows !== startRows) {
          current.commitRows(nextRows);
        }
        return { replaced, skipped };
      }
      patch({ running: false, notice: { kind: 'interrupted' } });
      return NO_RESULT;
    },
    subscribe: store.subscribe,
    getSnapshot: store.getSnapshot,
    dispose: () => {
      generation += 1;
      clearScope();
      lastWrite = null;
      rangeBeforeFind = null;
      unsubscribeFind?.();
      unsubscribeFind = null;
      subscribedFind = null;
      args = null;
    },
  };
};