// 追加(選択範囲の集計): 選択範囲の集計を求める薄いアダプタです(本体は core の controllers/selectionAggregatesRunner)。
//   同期経路は純関数を useMemo、大きな選択は useController でキーを渡して時間分割し、useSyncExternalStore で
//   進捗 / 完了を購読します。enabled=false(showSelectionAggregates=false / 下部バー非表示)では計算しません。
import { useMemo, useState, useSyncExternalStore } from 'react';
import type { GridColumn, GridSelection, GridSelectionAggregates, RowModel } from '../model/gridTypes';
import {
  createSelectionAggregatesRunner,
  resolveSyncSelectionAggregates,
  selectSelectionAggregatesResult,
} from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/selectionAggregatesRunner';
import {
  createSelectionAggregateTargetStabilizer,
  resolveSelectionAggregateTarget,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/selectionAggregates';
import type { MultiRangeSelectionCore } from '@ishibashi0112/spreadsheet-grid-core/internal/engine/multiRangeSelection';
import { useController } from './useController';

export type UseSelectionAggregatesArgs<T> = {
  enabled: boolean;
  selection: GridSelection;
  viewRowCount: number;
  orderedColumns: GridColumn<T>[];
  rowModel: RowModel<T>;
  // 追加(1.19.0 / 複数の範囲): 前の範囲(最後の範囲は selection)と、和の帯を作る部品(機能が無い・効いていなければ省く)。
  extraSelections?: readonly NonNullable<GridSelection>[] | undefined;
  multiRange?: Pick<MultiRangeSelectionCore, 'toRangeRects' | 'splitRangesIntoBands' | 'toRangesAggregateTarget'> | undefined;
};

export const useSelectionAggregates = <T,>({
  enabled,
  selection,
  viewRowCount,
  orderedColumns,
  rowModel,
  extraSelections,
  multiRange,
}: UseSelectionAggregatesArgs<T>): GridSelectionAggregates | null => {
  // columns をインラインで渡されても(毎レンダー新しい参照)、同じ範囲・同じ列なら対象の参照を保ちます
  //   (対象が変わると大きな選択の時間分割の計算が最初からやり直しになるため)。
  const [stabilizeTarget] = useState(() => createSelectionAggregateTargetStabilizer<T>());
  const target = useMemo(
    () =>
      stabilizeTarget(
        !enabled
          ? null
          : multiRange !== undefined && extraSelections !== undefined && extraSelections.length > 0
            ? // 複数の範囲: すべての範囲の和(重なったセルは 1 回)を数えます。
              multiRange.toRangesAggregateTarget(
                multiRange.splitRangesIntoBands(
                  multiRange.toRangeRects(
                    selection ? [...extraSelections, selection] : extraSelections,
                    viewRowCount,
                    orderedColumns.length,
                  ),
                ),
                orderedColumns,
              )
            : resolveSelectionAggregateTarget(selection, viewRowCount, orderedColumns),
      ),
    [stabilizeTarget, enabled, selection, viewRowCount, orderedColumns, extraSelections, multiRange],
  );
  const key = useMemo(() => ({ rowModel, target }), [rowModel, target]);
  const syncResult = useMemo(() => resolveSyncSelectionAggregates(key), [key]);
  const runner = useController(() => createSelectionAggregatesRunner<T>(), {
    ...key,
    needsAsync: syncResult === undefined,
  });
  const snapshot = useSyncExternalStore(runner.subscribe, runner.getSnapshot, runner.getSnapshot);
  // 計算中の値は呼ぶたびに新しいオブジェクトになるため memo して、slotContext の参照を無駄に変えないようにします。
  return useMemo(() => selectSelectionAggregatesResult(syncResult, snapshot, key), [syncResult, snapshot, key]);
};

export default useSelectionAggregates;