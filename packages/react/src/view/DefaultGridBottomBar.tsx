import type { ReactNode } from 'react';
import type { GridSelectionAggregates, SpreadsheetGridDerivedSummary } from '../model/gridTypes';
import { cx } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cx';
import {
  formatLocaleText,
  type ResolvedGridLocaleText,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeText';
import type { GridResolvedSlot } from '../model/gridTypes';
import type { GridSelectionAggregates as GridSelectionAggregatesView } from './GridSelectionAggregates';

// 変更(監査 M-04): slot context を丸ごと受け取るのをやめ、使うフィールドだけを props にしました
//   (DefaultGridTopBar と同じ理由。開発ビルドで全行の配列が props の差分記録に走査されるのを避けます)。
type DefaultGridBottomBarProps = {
  derivedSummary: SpreadsheetGridDerivedSummary;
  selectionAggregates?: GridSelectionAggregates | null;
  // 追加: Rows / Columns の件数 chips(左グループ)を表示するかどうかです(既定 true)。
  showCounts?: boolean;
  // 追加(slot-props): classNames.statusBar の解決済みスロット(既定バーの root .ssg-bar--bottom へ)。
  slot?: GridResolvedSlot;
  // 変更(差し込み式 段階 2): 集計の表示部品(機能 features/selectionAggregates から。無ければ出さない)。
  SelectionAggregates?: typeof GridSelectionAggregatesView;
  // 追加(段階 2 DU-18): 文言。変更(英語対応の見直し): 必須に(集計の部品へそのまま渡すため。シェルが機能の文言を
  //   重ねたものを渡す)。
  localeTexts: ResolvedGridLocaleText;
  // 追加(1.8.0 / 変更の追跡): 未保存の変更の件数の文字(「未保存 2 行・3 セル」。無ければ null = 出さない)。
  unsavedText?: string | null;
  // 追加(1.13.0 / 差分の表示): 差分の件数と変更を回る ▲ ▼(trackChanges の baseline のとき。未保存の件数の場所に出す)。
  diffChip?: ReactNode;
  // 追加(1.15.0 / 読み込み中): 件数の所に出す「読み込み中」(loading のとき。無ければ null = 件数)。
  loadingText?: string | null;
  // 追加(1.15.0 / ページ送り): 右端のページ送り(pagination のとき。無ければ出さない)。
  pager?: ReactNode;
};

// 追加: Grid 下部の既定ステータスバーです。
// 変更(UI CSS移行): インライン style(gridBarStyles)を撤去し、styles.css の .ssg-bar-* クラスへ移行。
// 変更(件数トグル): Rows / Columns の件数 chips(左グループ)を showCounts で出し分けます。
//   右グループ(Active / Selection / 選択統計 / Cols)は本値の影響を受けず常時表示します。
// 追加(選択範囲の集計): 平均 / データの個数 / 合計を右グループの隣に出します(2 セル以上の選択時)。
//   変更(見直し): 右グループの中に足すとバーが折り返して高さが変わり(選択のたびにページが上下する)、CJK の
//   フォールバックフォントで行も 1px 伸びていたため、バーの空きにだけ置く別の要素にしました(SelectionAggregates。
//   差し込み式 段階 2 で view/GridSelectionAggregates へ移し、機能の表から受け取ります)。
//   件数あり: [件数][集計(空きを埋めて右寄せ)][右グループ]、件数なし: [右グループ][集計(左寄せ)]。
//   どちらも既存のグループの位置と折り返しは変わりません。
export function DefaultGridBottomBar({
  derivedSummary,
  selectionAggregates,
  showCounts = true,
  slot,
  SelectionAggregates,
  localeTexts,
  unsavedText = null,
  diffChip = null,
  loadingText = null,
  pager = null,
}: DefaultGridBottomBarProps) {
  // 追加(1.8.0): 未保存の件数のチップ(件数のグループの後ろ。件数を出さないときは右のグループの先頭)。
  //   変更(1.13.0): 差分の表示のときは差分の件数と ▲ ▼ を同じ場所に出します。
  const unsavedChip =
    diffChip ?? (unsavedText !== null ? <span className="ssg-bar-chip ssg-bar-chip--unsaved">{unsavedText}</span> : null);
  const aggregates = SelectionAggregates ? (
    <SelectionAggregates aggregates={selectionAggregates} trailing={!showCounts} localeTexts={localeTexts} />
  ) : null;

  return (
    <div className={cx('ssg-bar--bottom', pager !== null && 'ssg-bar--paged', slot?.className)} style={slot?.style}>
      <div className="ssg-bar-container">
        {showCounts ? (
          <div className="ssg-bar-group">
            {/* 変更(1.15.0): 読み込み中は件数の所に「読み込み中」(引き継ぎ仕様の 8)。 */}
            <span className={cx('ssg-bar-chip', loadingText !== null && 'ssg-bar-chip--loading')}>
              {loadingText ?? derivedSummary.rowSummaryText}
            </span>
            <span className="ssg-bar-chip">
              {derivedSummary.columnSummaryText}
            </span>
            {unsavedChip}
          </div>
        ) : null}
        {showCounts ? aggregates : null}

        <div className="ssg-bar-group">
          {showCounts || loadingText === null ? null : (
            <span className="ssg-bar-chip ssg-bar-chip--loading">{loadingText}</span>
          )}
          {showCounts ? null : unsavedChip}
          {/* 変更(段階 2 DU-18): 文言を localeText から(既定は「セル B3」「範囲 B3:D5」「9 セル / 3 行」「3 列」)。 */}
          <span className="ssg-bar-chip">
            {formatLocaleText(localeTexts.activeCell, { cell: derivedSummary.activeCellLabel })}
          </span>
          <span className="ssg-bar-chip">
            {formatLocaleText(localeTexts.selection, { range: derivedSummary.selectionLabel })}
          </span>
          <span className="ssg-bar-chip">{derivedSummary.selectionStatsText}</span>
          <span className="ssg-bar-chip">{derivedSummary.selectedColumnsText}</span>
        </div>
        {showCounts ? null : aggregates}
        {pager}
      </div>
    </div>
  );
}

export default DefaultGridBottomBar;