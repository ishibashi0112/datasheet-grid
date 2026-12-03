// 追加(1.13.0 / 差分の表示 trackChanges の baseline): 差分の表示の文字(下部バーの件数・変更のセルの説明)の純関数です。
//   比べ方と印は変更の追跡(logic/changeTracking・controllers/changeTracker)と同じで、ここは文言だけを差分の言い方にします
//   (「未保存」ではなく「変更」。保存済みの値 = baseline の値)。
import type { GridColumn } from '../model/gridTypes.unbound';
import { formatLocaleText, type FeatureLocaleText } from './localeText';
import type { DEFAULT_DIFF_VIEW_LOCALE_TEXT } from './localeTextFeatures';
import { formatSavedValueText, type ChangeTrackingTexts } from './changeTracking';

// 機能の文言(本体の既定に変更の追跡と差分の表示の既定を重ねたもの)。
export type DiffViewTexts = ChangeTrackingTexts & FeatureLocaleText<typeof DEFAULT_DIFF_VIEW_LOCALE_TEXT>;

// 変更のセルのツールチップと読み上げの説明(「変更(前: 120)」)。
export const describeDiffCell = <T,>(column: GridColumn<T>, row: T, baselineValue: unknown, texts: DiffViewTexts): string => {
  const text = formatSavedValueText(column, row, baselineValue, texts);
  return formatLocaleText(texts.diffChangedCell, { value: text.trim() === '' ? texts.unsavedEmptyValue : text });
};

// 下部バーの件数(「追加 1 行」「削除 2 行」「変更 3 セル(2 行)」の 3 つ。色の点を付けて並べる。0 件も出す = 比べていることが
//   見える)。大きな表を初めて比べている途中(結果がまだ無い)は null(「比べています…」を出す)。
export type DiffSummaryPart = { kind: 'added' | 'removed' | 'changed'; text: string };

export const formatDiffSummaryParts = (
  summary: { rowCount: number; cellCount: number; addedCount?: number | undefined; removedCount?: number | undefined },
  ready: boolean,
  texts: DiffViewTexts,
): DiffSummaryPart[] | null => {
  if (!ready) {
    return null;
  }
  return [
    { kind: 'added', text: formatLocaleText(texts.unsavedAddedRows, { rows: summary.addedCount ?? 0 }) },
    { kind: 'removed', text: formatLocaleText(texts.unsavedRemovedRows, { rows: summary.removedCount ?? 0 }) },
    { kind: 'changed', text: formatLocaleText(texts.diffChanges, { rows: summary.rowCount, cells: summary.cellCount }) },
  ];
};

// 変更のセルの前の値(showOriginal。セルの中に今の値と並べる文字。空は「(空)」)。
export const formatDiffOriginalText = <T,>(column: GridColumn<T>, row: T, baselineValue: unknown, texts: DiffViewTexts): string => {
  const text = formatSavedValueText(column, row, baselineValue, texts);
  return text.trim() === '' ? texts.unsavedEmptyValue : text;
};