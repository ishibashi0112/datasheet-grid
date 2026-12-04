// 追加(非依存化 ④-1): model/gridStore(React 非依存の外部 store)を React から購読する薄い hook です。
//   useSyncExternalStore で store の state を読み、従来の useReducer と同じ [uiState, dispatch] を
//   返します。dispatch は store のメソッドで参照が安定しています。getServerSnapshot にも getState を
//   渡し、SSR(website の Next.js)でも初期 state で描画できるようにします。
import { useMemo, useSyncExternalStore } from 'react';
import {
  resolveUpdater,
  type GridStore,
  type GridViewState,
  type Updater,
} from '@ishibashi0112/spreadsheet-grid-core/internal/model/gridStore';
import type { GridUiState } from '../model/gridTypes';

export function useGridStore(
  store: GridStore,
): [GridUiState, GridStore['dispatch']] {
  const state = useSyncExternalStore(
    store.subscribe,
    store.getState,
    store.getState,
  );
  return [state, store.dispatch];
}

// 追加(非依存化 ④-2): view スライス(ビューポート計測 / ホバー)の購読と、フィールド別の setter です。
//   setter は旧 useState の setter と同じ呼び出し形(値 or 関数)で、参照は store に対して安定です
//   (useMemo)。旧コードの `const [scrollTop, setScrollTop] = useState(0)` 等の置き換え先。
//   変更(作り直しの確認 N-1): 省略可のフィールド(editorInitialValue)も setter は必ずあり、undefined は渡しません。
//   変更(1.5.0 の後): maxBodyPx(縮めたスクロールの上限)は core の scrollSyncController だけが書くので setter を作りません。
//   変更(1.10.0): 入力行の下書き newRowDraft も core の engine/newRowController だけが書くので作りません。
//   変更(1.13.0): 変更を回って着いた削除の行 changeNavRowKey(と印を付けたときのアクティブセル changeNavActiveCell)も
//   シェルの setChangeNavRow だけが書くので作りません。回った先の読み上げ changeNavAnnouncement もシェルの announceChangeNav だけ。
export type GridViewStateSetters = {
  [K in Exclude<keyof GridViewState, 'maxBodyPx' | 'newRowDraft' | 'changeNavRowKey' | 'changeNavActiveCell' | 'changeNavAnnouncement'> as `set${Capitalize<K>}`]-?: (
    next: Updater<Exclude<GridViewState[K], undefined>>,
  ) => void;
};

export function useGridViewState(
  store: GridStore,
): [GridViewState, GridViewStateSetters] {
  const view = useSyncExternalStore(
    store.subscribe,
    store.getViewState,
    store.getViewState,
  );
  const setters = useMemo<GridViewStateSetters>(() => {
    const field =
      <K extends keyof GridViewState>(key: K) =>
      (next: Updater<GridViewState[K]>) => {
        store.setViewState((prev) => ({
          [key]: resolveUpdater(next, prev[key]),
        }));
      };
    return {
      setScrollTop: field('scrollTop'),
      setViewportWidth: field('viewportWidth'),
      setViewportHeight: field('viewportHeight'),
      setHoveredRowIndex: field('hoveredRowIndex'),
      setHoveredColumnIndex: field('hoveredColumnIndex'),
      setIsCornerHovered: field('isCornerHovered'),
      // 追加(motion-4 / M-3): コピー範囲(動く点線)。
      setCopiedRange: field('copiedRange'),
      // 追加(作り直しの確認 N-1): 編集を始めるときのエディタの初期値。
      setEditorInitialValue: (next: Updater<string>) => {
        store.setViewState((prev) => ({
          editorInitialValue: resolveUpdater(next, prev.editorInitialValue ?? ''),
        }));
      },
    };
  }, [store]);
  return [view, setters];
}