// 追加(1.12.0 / 検索と置換): 検索バーの置換の段(置換後の文字・選んだ範囲だけ・置換 / すべて置換)の状態と書き込みを持つ
//   コントローラです(React 非依存。機能 findReplace だけが作る)。
//   - 探す文字・ヒット・カレントは検索のコントローラ(findController)のまま。置換はカレントのヒットのセル、またはすべての
//     行を調べて、logic/findReplace の決まり(文字の列と選択の列だけ・書けないセルと入力の検査で断られる値は飛ばす)で書きます。
//   - 書き込みは 1 回の commitRows(シェルが履歴付きの onRowsChange へ渡す = 元に戻すが 1 回・変更の追跡の印も付く)。
//   - すべて置換は検索の上限(MAX_FIND_MATCHES)に関係なくすべての行を時間で分けて調べ、その間は running = true。調べている間に
//     行が変わったら、新しい行で調べ直します。
//   - 「選んだ範囲だけ」は入れたときの選択の範囲(表のビューの行 × colIndex)。シェルは snapshot.scope を検索の args.scope へ
//     渡します(件数・印・↑↓ も範囲の中だけ = Excel と同じ)。表の見え方(並び・絞り込み・列)が変わったら外します。
import type { GridColumn, GridSelection, RowModel, SpreadsheetGridProps } from '../model/gridTypes.unbound';
import { isCellEditable, resolveCanEditCellContext } from '../utils/permissions';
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
  | { kind: 'cellSkipped'; reason: FindReplaceSkipReason }
  | { kind: 'scopeNeedsRange' };

export type FindReplaceSnapshot = {
  // 置換の段を開いているか(Ctrl+H / ▸ / openFind({ replace: true }))。
  expanded: boolean;
  replacement: string;
  scope: FindScope | null;
  // すべて置換の途中か(ボタンを止める)。
  running: boolean;
  notice: FindReplaceNotice | null;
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
  // 書いてよいセルか(貼り付けと同じ = グリッドの readOnly・列・canEditCell)。
  readOnly: boolean;
  canEditCell: SpreadsheetGridProps<T>['canEditCell'];
  commitRows: (nextRows: T[]) => void;
  // 今の選択(イベントの時点の値。「選んだ範囲だけ」を入れたときに読む)と表のビューの行の数。
  getSelection: () => GridSelection;
  viewRowCount: number;
  // 表の見え方(並び・絞り込み・グループの開閉・行の数・列)。どれかが変わったら範囲を外します(Object.is で比べる)。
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

const isSameSignature = (a: readonly unknown[], b: readonly unknown[]): boolean =>
  a.length === b.length && a.every((value, index) => Object.is(value, b[index]));

export const createFindReplaceController = <T,>(): FindReplaceController<T> => {
  let args: FindReplaceArgs<T> | null = null;
  let generation = 0;
  let unsubscribeFind: (() => void) | null = null;
  let subscribedFind: FindController<T> | null = null;
  let lastFindQuery = '';
  let lastFindOpen = false;
  const store = createValueStore<FindReplaceSnapshot>({
    expanded: false,
    replacement: '',
    scope: null,
    running: false,
    notice: null,
  });
  const patch = (next: Partial<FindReplaceSnapshot>) => {
    store.setSnapshot({ ...store.getSnapshot(), ...next });
  };

  // 検索を閉じたら範囲と知らせを外し、探す文字を変えたら知らせを外します。
  const onFindChange = () => {
    const find = args?.find;
    if (!find) {
      return;
    }
    const s = find.getSnapshot();
    if (lastFindOpen && !s.open) {
      generation += 1;
      patch({ scope: null, notice: null, running: false });
    } else if (s.query !== lastFindQuery && store.getSnapshot().notice !== null) {
      patch({ notice: null });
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
    return decided === null ? null : { replacement: decided, row, column };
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
        if (s.expanded || s.scope !== null || s.running || s.notice !== null) {
          generation += 1;
          patch({ expanded: false, scope: null, running: false, notice: null });
        }
        return;
      }
      if (s.scope !== null && previous !== null && !isSameSignature(previous.viewSignature, next.viewSignature)) {
        patch({ scope: null });
      }
    },
    open: (withReplace, query) => {
      const current = args;
      if (!current) {
        return;
      }
      const wasOpen = current.find.getSnapshot().open;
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
        patch({ scope: null, notice: null });
        return true;
      }
      const scope = resolveFindScopeFromSelection(current.getSelection(), current.viewRowCount, current.columns.length);
      if (scope === null || (scope.endRow - scope.startRow + 1) * (scope.endCol - scope.startCol + 1) < 2) {
        patch({ notice: { kind: 'scopeNeedsRange' } });
        return false;
      }
      patch({ scope, notice: null });
      return true;
    },
    replaceCurrent: (text) => {
      const current = args;
      const replacement = takeReplacement(text);
      const query = activeQuery();
      if (!current?.enabled || query === null || store.getSnapshot().running) {
        return NO_RESULT;
      }
      const findSnapshot = current.find.getSnapshot();
      const match = findSnapshot.currentIndex === null ? undefined : findSnapshot.matches[findSnapshot.currentIndex];
      if (!match) {
        return NO_RESULT;
      }
      const decided = decideAt(current, query, replacement, match.rowIndex, match.colIndex);
      if (decided === null) {
        current.find.continueAfter(match.rowIndex, match.colIndex, false);
        return NO_RESULT;
      }
      const result = decided.replacement;
      if (result.action === 'skip') {
        patch({ notice: { kind: 'cellSkipped', reason: result.reason } });
        current.find.continueAfter(match.rowIndex, match.colIndex, false);
        return { replaced: 0, skipped: result.count };
      }
      const sourceIndex = current.rowModel.getSourceIndex(match.rowIndex);
      if (sourceIndex === undefined) {
        return NO_RESULT;
      }
      patch({ notice: { kind: 'result', replaced: result.count, skipped: 0 } });
      const nextRows = applyFindReplaceWrites(current.rows, [{ sourceIndex, column: decided.column, value: result.value }]);
      // 値が変わらない置換(大文字と小文字だけ違う文字を同じ文字へ など)は書かず、すぐ次へ移ります(行が変わらないので探し直さない)。
      if (nextRows === current.rows) {
        current.find.continueAfter(match.rowIndex, match.colIndex, false);
      } else {
        current.find.continueAfter(match.rowIndex, match.colIndex, true);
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
      patch({ running: true, notice: null });
      // 調べている間に行が変わったら、新しい行で調べ直します(古い行へ書いた値で、その間の変更を消さないため)。
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const current = args;
        if (!current?.enabled || generation !== myGeneration) {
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
              if (!inScope(current, scope, rowIndex, colIndex)) {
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
          { isCancelled: () => generation !== myGeneration },
        );
        if (!completed || generation !== myGeneration) {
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
      patch({ running: false });
      return NO_RESULT;
    },
    subscribe: store.subscribe,
    getSnapshot: store.getSnapshot,
    dispose: () => {
      generation += 1;
      unsubscribeFind?.();
      unsubscribeFind = null;
      subscribedFind = null;
      args = null;
    },
  };
};