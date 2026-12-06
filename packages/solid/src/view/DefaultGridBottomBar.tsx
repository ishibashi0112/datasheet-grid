// 既定の下部バー(件数・アクティブセル・範囲・選択の大きさ)。React 版の view/DefaultGridBottomBar.tsx と同じ DOM と class。
//   選択範囲の集計(平均 / 個数 / 合計)は機能(features/selectionAggregates)の部品で、ある構成だけ出します。置き場所は
//   React 版と同じ: 件数あり = [件数][集計(空きを埋めて右寄せ)][右グループ]、件数なし = [右グループ][集計(左寄せ)]。
import { Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import type {
  GridSelectionAggregates as GridSelectionAggregatesValue,
  SpreadsheetGridDerivedSummary,
} from '@ishibashi0112/spreadsheet-grid-core';
import { formatLocaleText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeText';
import type { GridResolvedSlot } from '../model/gridTypes';
import { useGridLocaleText } from '../context/localeText';
import type { GridSelectionAggregates } from './GridSelectionAggregates';

type DefaultGridBottomBarProps = {
  derivedSummary: SpreadsheetGridDerivedSummary;
  showCounts: boolean;
  slot?: GridResolvedSlot | undefined;
  selectionAggregates?: GridSelectionAggregatesValue | null | undefined;
  // 集計の表示部品(機能 features/selectionAggregates から。無ければ出さない)。
  SelectionAggregates?: typeof GridSelectionAggregates | undefined;
  // 追加(1.8.0 / 変更の追跡): 未保存の変更の件数の文字(「未保存 2 行・3 セル」。無ければ null = 出さない。React 版と同じ)。
  unsavedText?: string | null | undefined;
  // 追加(1.13.0 / 差分の表示): 差分の件数と変更を回る ▲ ▼(trackChanges の baseline のとき。未保存の件数の場所に出す。React 版と同じ)。
  diffChip?: JSX.Element | undefined;
  // 追加(1.15.0 / loading): 読み込み中の文字(件数の所に出す。読み込み中でなければ null。React 版と同じ)。
  loadingText?: string | null | undefined;
  // 追加(1.15.0 / ページ送り): 右のページ送りの部品(無ければ出さない。React 版と同じ)と、ページ送りが効いているか(バーを
  //   コンテナクエリの器にする class。部品は 1 回だけ読むので別に渡す)。
  pager?: JSX.Element | undefined;
  paged?: boolean | undefined;
};

export function DefaultGridBottomBar(props: DefaultGridBottomBarProps) {
  const texts = useGridLocaleText();
  const aggregates = (trailing: boolean) => {
    const SelectionAggregates = props.SelectionAggregates;
    return SelectionAggregates ? (
      <SelectionAggregates aggregates={props.selectionAggregates} trailing={trailing} />
    ) : null;
  };
  // 追加(1.8.0): 未保存の件数のチップ(件数のグループの後ろ。件数を出さないときは右のグループの先頭。React 版と同じ)。
  //   変更(1.13.0): 差分の表示のときは差分の件数と ▲ ▼ を同じ場所に出します(未保存の件数の文字は null)。
  const unsavedChip = () => (
    <>
      {props.diffChip}
      <Show when={props.unsavedText}>
        {(text) => <span class="ssg-bar-chip ssg-bar-chip--unsaved">{text()}</span>}
      </Show>
    </>
  );
  return (
    <div
      class={['ssg-bar--bottom', { 'ssg-bar--paged': props.paged === true }, props.slot?.className]}
      style={props.slot?.style}
    >
      <div class="ssg-bar-container">
        <Show when={props.showCounts}>
          <div class="ssg-bar-group">
            {/* 変更(1.15.0): 読み込み中は件数の所に「読み込み中」(React 版と同じ)。 */}
            <span class={['ssg-bar-chip', { 'ssg-bar-chip--loading': props.loadingText != null }]}>
              {props.loadingText ?? props.derivedSummary.rowSummaryText}
            </span>
            <span class="ssg-bar-chip">{props.derivedSummary.columnSummaryText}</span>
            {unsavedChip()}
          </div>
          {aggregates(false)}
        </Show>
        <div class="ssg-bar-group">
          <Show when={!props.showCounts && props.loadingText != null}>
            <span class="ssg-bar-chip ssg-bar-chip--loading">{props.loadingText}</span>
          </Show>
          <Show when={!props.showCounts}>{unsavedChip()}</Show>
          <span class="ssg-bar-chip">
            {formatLocaleText(texts().activeCell, { cell: props.derivedSummary.activeCellLabel })}
          </span>
          <span class="ssg-bar-chip">
            {formatLocaleText(texts().selection, { range: props.derivedSummary.selectionLabel })}
          </span>
          <span class="ssg-bar-chip">{props.derivedSummary.selectionStatsText}</span>
          <span class="ssg-bar-chip">{props.derivedSummary.selectedColumnsText}</span>
        </div>
        <Show when={!props.showCounts}>{aggregates(true)}</Show>
        {props.pager}
      </div>
    </div>
  );
}