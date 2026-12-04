// 追加(本体分解 E-2): 「live 値を静止後に一度だけ反映する」購読可能ストアです(React 非依存)。
//   旧 SpreadsheetGrid.tsx の serverSide query debounce(useState × 2 + setTimeout effect)の置き換えで、
//   update({ value, enabled }) は旧 effect の deps(値 / enabled)が変わったときだけタイマーを張り直します。
//   enabled=false(clientSide)では反映しません(snapshot は初期値のまま)。dispose でタイマーを止めます。
import { createValueStore } from '../logic/valueStore';

export type DebouncedValueArgs<V> = { value: V; enabled: boolean };

export type DebouncedValueStore<V> = {
  update: (args: DebouncedValueArgs<V>) => void;
  getSnapshot: () => V;
  subscribe: (listener: () => void) => () => void;
  // 追加(1.14.0 / エージェントの道具の別視点のレビュー M-4): 反映を待っている間(タイマーがある)か。
  isPending: () => boolean;
  dispose: () => void;
};

export const createDebouncedValueStore = <V,>(
  initial: V,
  delayMs: number,
  // isPending で「反映する値が今と同じ」とみなす比べ方(既定 Object.is)。同じ値を待つ間は待っていないことにします。
  isSame: (a: V, b: V) => boolean = Object.is,
): DebouncedValueStore<V> => {
  const store = createValueStore(initial);
  let timer: ReturnType<typeof setTimeout> | null = null;
  let last: DebouncedValueArgs<V> | null = null;
  const clear = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };
  return {
    update: ({ value, enabled }) => {
      if (last !== null && Object.is(last.value, value) && last.enabled === enabled) {
        return;
      }
      last = { value, enabled };
      clear();
      if (!enabled) {
        return;
      }
      timer = setTimeout(() => {
        timer = null;
        store.setSnapshot(value);
      }, delayMs);
    },
    getSnapshot: store.getSnapshot,
    subscribe: store.subscribe,
    // 変更(1.14.0 の実アプリの点検): 付けた直後の 1 回目(今と同じ条件)は待っていないことにします(これまでは付けてから
    //   300ms の間 getRowCounts().loading が true だった)。
    isPending: () => timer !== null && last !== null && !isSame(last.value, store.getSnapshot()),
    dispose: clear,
  };
};