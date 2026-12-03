// 追加(motion-6 / M-2): rows の参照が変わったとき、値が変わったセルへ一過性のフラッシュ(ssg-body-cell--changed)を
//   直付けし、数値は旧値 → 新値へカウントアップ(文字ノードの nodeValue を rAF で補間)する DOM コントローラです
//   (React 非依存)。セル編集 / 貼り付け / クリア / undo・redo / 外部からの rows 差し替えのすべてが対象で、
//   「どこが変わったか」を一瞬で知らせます(highlightChanges。clientSide 専用)。
//   差分の取り方(コスト上限):
//   - 行は参照で比較し、同じ参照の行は飛ばします(グリッド起点の編集は変更行だけ新しいオブジェクトになる)。
//   - 参照が違う行は rowKey が一致することを確認します(一致しない = 挿入 / 削除 / 並べ替え = 構造変化)。構造変化と
//     参照の違う行が MAX_CHANGED_ROWS を超える場合(データの読み直し)は何もしません。
//   - 変わったセルが MAX_FLASH_CELLS を超えたら何もせず、MAX_TWEEN_CELLS を超えたらフラッシュだけ(トゥイーンなし)。
//   - DOM は描画中のセルだけを探します(仮想化の外は触らない)。既定セル(文字ノード 1 つ)だけトゥイーンし、
//     renderCell 列はフラッシュのみ。トゥイーン中の表示は column.valueFormatter で整形します。
//   - 追加(1.5.0 / Solid 版の速さ): 光っている間に行の要素が別の行に使い回されたら(Solid 版。data-row-key が変わる)、その行の
//     セルの光りとトゥイーンをやめます(新しい行のセルが光ったり、前の行の数が書かれたりしないように。React 版は要素ごと消える)。
import type { GridColumn, GridRowKey } from '../model/gridTypes.unbound';
import { getCellValue } from '../utils/permissions';
import { isInsideDetailCardOf } from '../logic/detailRow';
import { observeRowRekeys } from '../utils/rowRekeyObserver';
import { formatCellText } from '../logic/cellText';
import { isSameCellValue } from '../logic/multiSelect';

type ReadonlyRef<V> = { readonly current: V };

export type ChangeHighlightArgs<T> = {
  enabled: boolean;
  rows: readonly T[];
  rowKeyGetter: (row: T, index: number) => GridRowKey;
  columns: readonly GridColumn<T>[];
  scrollContainerRef: ReadonlyRef<HTMLElement | null>;
};

export type ChangeHighlightController<T> = {
  update: (args: ChangeHighlightArgs<T>) => void;
  dispose: () => void;
};

export const CHANGED_CLASS_NAME = 'ssg-body-cell--changed';
export const MAX_CHANGED_ROWS = 5000;
export const MAX_FLASH_CELLS = 2000;
export const MAX_TWEEN_CELLS = 200;
// animationend が届かないときのフォールバック。
export const CHANGED_FALLBACK_MS = 1500;
// トゥイーンの既定継続時間(--ssg-motion-base が読めない環境)。
const DEFAULT_TWEEN_MS = 260;

type ChangedCell<T> = {
  rowKey: GridRowKey;
  column: GridColumn<T>;
  row: T;
  prevValue: unknown;
  nextValue: unknown;
};

// 変更(1.11.0): 既定の文字は datetime を 'YYYY-MM-DD HH:mm' に(logic/cellText)。
const formatValue = <T,>(column: GridColumn<T>, row: T, value: unknown): string => formatCellText(column, value, row);

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

// CSS の継続時間(例 "260ms" / "0.26s" / "0ms")を ms へ。読めなければ既定。
export const parseCssDuration = (raw: string | null | undefined, fallback: number): number => {
  if (!raw) {
    return fallback;
  }
  const text = raw.trim();
  const match = /^(-?[\d.]+)\s*(ms|s)$/.exec(text);
  if (!match) {
    return fallback;
  }
  const value = Number(match[1]);
  if (!Number.isFinite(value)) {
    return fallback;
  }
  return match[2] === 's' ? value * 1000 : value;
};

export const diffChangedCells = <T,>(
  prevRows: readonly T[],
  prevKeyOf: (row: T, index: number) => GridRowKey,
  nextRows: readonly T[],
  nextKeyOf: (row: T, index: number) => GridRowKey,
  columns: readonly GridColumn<T>[],
): ChangedCell<T>[] | null => {
  if (prevRows.length !== nextRows.length) {
    return null;
  }
  const changed: ChangedCell<T>[] = [];
  let changedRows = 0;
  for (let index = 0; index < nextRows.length; index += 1) {
    const prevRow = prevRows[index];
    const nextRow = nextRows[index];
    if (prevRow === nextRow) {
      continue;
    }
    changedRows += 1;
    if (changedRows > MAX_CHANGED_ROWS) {
      return null;
    }
    const rowKey = nextKeyOf(nextRow, index);
    if (prevKeyOf(prevRow, index) !== rowKey) {
      return null;
    }
    for (const column of columns) {
      const prevValue = getCellValue(prevRow, column);
      const nextValue = getCellValue(nextRow, column);
      // 1.11.0: 複数選択の列は中身で比べます(並びが同じ別の配列で光らせない)。
      if (isSameCellValue(column, nextRow, prevValue, nextValue)) {
        continue;
      }
      changed.push({ rowKey, column, row: nextRow, prevValue, nextValue });
      if (changed.length > MAX_FLASH_CELLS) {
        return null;
      }
    }
  }
  return changed;
};

const cssEscape = (value: string): string =>
  typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
    ? CSS.escape(value)
    : value.replace(/["\\]/g, '\\$&');

export const createChangeHighlightController = <T,>(): ChangeHighlightController<T> => {
  let prev: { rows: readonly T[]; rowKeyGetter: (row: T, index: number) => GridRowKey } | null = null;
  const timers = new Map<HTMLElement, ReturnType<typeof setTimeout>>();
  const tweens = new Set<number>();
  // 追加(FC-14 の見直し): 文字ノードごとに動いている補間の印。セルの値がまた変わったら(補間しない大きな更新でも)消して
  //   止めます(途中の文字と同じ文字を React が書くと、文字の比較だけでは気づけず古い値で終わっていた)。
  const tweenTokens = new WeakMap<Text, object>();
  // 追加(1.5.0): 光っているセルがある間だけ、行の要素の使い回しを見張ります。
  let stopWatchingRekeys: (() => void) | null = null;

  const clear = (el: HTMLElement) => {
    el.classList.remove(CHANGED_CLASS_NAME);
    const timer = timers.get(el);
    if (timer !== undefined) {
      clearTimeout(timer);
      timers.delete(el);
    }
    if (timers.size === 0 && stopWatchingRekeys) {
      stopWatchingRekeys();
      stopWatchingRekeys = null;
    }
  };

  const watchRekeys = (container: HTMLElement) => {
    if (stopWatchingRekeys) {
      return;
    }
    stopWatchingRekeys = observeRowRekeys(container, (row) => {
      for (const cell of Array.from(timers.keys())) {
        if (row.contains(cell)) {
          const node = textNodeOf(cell);
          if (node) tweenTokens.delete(node);
          clear(cell);
        }
      }
    });
  };

  const flash = (el: HTMLElement) => {
    // 連続変更でも再生し直す(クラスを外して reflow を挟む)。
    clear(el);
    void el.offsetWidth;
    el.classList.add(CHANGED_CLASS_NAME);
    const handleEnd = () => {
      el.removeEventListener('animationend', handleEnd);
      clear(el);
    };
    el.addEventListener('animationend', handleEnd);
    timers.set(
      el,
      setTimeout(() => {
        el.removeEventListener('animationend', handleEnd);
        clear(el);
      }, CHANGED_FALLBACK_MS),
    );
  };

  // 既定セル(span > 文字ノード 1 つ)の文字ノードを返す。renderCell 列や複合内容では null。
  const textNodeOf = (cell: HTMLElement): Text | null => {
    const span = cell.firstElementChild;
    if (!span || span.childNodes.length !== 1) {
      return null;
    }
    const node = span.firstChild;
    return node && node.nodeType === Node.TEXT_NODE ? (node as Text) : null;
  };

  const tween = (cell: HTMLElement, change: ChangedCell<T>, durationMs: number) => {
    if (!isFiniteNumber(change.prevValue) || !isFiniteNumber(change.nextValue) || durationMs <= 0) {
      return;
    }
    if (typeof requestAnimationFrame !== 'function') {
      return;
    }
    const node = textNodeOf(cell);
    if (!node) {
      return;
    }
    const finalText = node.nodeValue ?? '';
    const from = change.prevValue;
    const to = change.nextValue;
    // 小数桁は新値に合わせる(最大 2)。
    const decimalsMatch = /\.(\d+)$/.exec(String(to));
    const decimals = Math.min(2, decimalsMatch ? decimalsMatch[1].length : 0);
    const start = performance.now();
    // 変更(1.0 前の最終チェック FC-14): 最後に書いた文字を控え、途中で別の値に描き直されていたら(同じセルの次の変更を
    //   React が書いた / 次のトゥイーンが始まった)何も書かずにやめます。旧実装は最後のフレームで古い値を書き戻し、
    //   値が null に変わっても「20」のまま残っていた。
    let written = formatValue(change.column, change.row, from);
    node.nodeValue = written;
    const token = {};
    tweenTokens.set(node, token);
    const step = (now: number) => {
      tweens.delete(frameId);
      if (tweenTokens.get(node) !== token || node.nodeValue !== written) {
        return;
      }
      const progress = Math.min(1, (now - start) / durationMs);
      if (progress >= 1 || node.parentNode === null) {
        node.nodeValue = finalText;
        return;
      }
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Number((from + (to - from) * eased).toFixed(decimals));
      written = formatValue(change.column, change.row, current);
      node.nodeValue = written;
      frameId = requestAnimationFrame(step);
      tweens.add(frameId);
    };
    let frameId = requestAnimationFrame(step);
    tweens.add(frameId);
  };

  return {
    update: (args) => {
      const { enabled, rows, rowKeyGetter, columns, scrollContainerRef } = args;
      const previous = prev;
      prev = { rows, rowKeyGetter };
      if (!enabled || previous === null || previous.rows === rows) {
        return;
      }
      const container = scrollContainerRef.current;
      if (!container) {
        return;
      }
      const changed = diffChangedCells(previous.rows, previous.rowKeyGetter, rows, rowKeyGetter, columns);
      if (!changed || changed.length === 0) {
        return;
      }
      const durationMs = parseCssDuration(
        getComputedStyle(container).getPropertyValue('--ssg-motion-base'),
        DEFAULT_TWEEN_MS,
      );
      const allowTween = changed.length <= MAX_TWEEN_CELLS;
      for (const change of changed) {
        const selector = `.ssg-body-row[data-row-key="${cssEscape(String(change.rowKey))}"] .ssg-body-cell[data-ssg-col-key="${cssEscape(String(change.column.key))}"]`;
        container.querySelectorAll<HTMLElement>(selector).forEach((cell) => {
          // 変更(1.0 前の最終チェック FC-15): 展開行の中の入れ子のグリッドのセル(同じ行キー / 列キー)には付けません。
          if (isInsideDetailCardOf(container, cell)) return;
          const node = textNodeOf(cell);
          if (node) tweenTokens.delete(node);
          flash(cell);
          if (allowTween && !change.column.renderCell) {
            tween(cell, change, durationMs);
          }
        });
      }
      if (timers.size > 0) {
        watchRekeys(container);
      }
    },
    dispose: () => {
      for (const el of Array.from(timers.keys())) {
        clear(el);
      }
      stopWatchingRekeys?.();
      stopWatchingRekeys = null;
      if (typeof cancelAnimationFrame === 'function') {
        for (const id of tweens) {
          cancelAnimationFrame(id);
        }
      }
      tweens.clear();
      prev = null;
    },
  };
};
