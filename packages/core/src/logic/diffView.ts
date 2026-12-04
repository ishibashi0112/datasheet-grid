// 追加(1.13.0 / 差分の表示 trackChanges の baseline): 差分の表示の文字(下部バーの件数・変更のセルの説明)の純関数です。
//   比べ方と印は変更の追跡(logic/changeTracking・controllers/changeTracker)と同じで、ここは文言だけを差分の言い方にします
//   (「未保存」ではなく「変更」。保存済みの値 = baseline の値)。
import type { GridColumn, GridRowKey, RowModel } from '../model/gridTypes.unbound';
import { getCellValue } from '../utils/permissions';
import { formatLocaleText, type FeatureLocaleText } from './localeText';
import type { DEFAULT_DIFF_VIEW_LOCALE_TEXT } from './localeTextFeatures';
import { formatSavedValueText, type ChangeTrackingTexts } from './changeTracking';
import type { ChangeTarget } from './changeNavigation';
import { resolveFirstDataColIndex } from './detailRow';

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

// 追加(1.13.0 の実アプリでの点検 RD4-02): ▲ ▼(goToNextChange / goToPrevChange)で回った先の読み上げ(aria-live)。フォーカスは
//   ▲ ▼ に残る(アクティブセルの読み上げは届かない)・削除の行はアクティブセルを置かないので、着いた所を文字で知らせます
//   (「第4条 の 数量: 変更(前: 120)(3 / 12)」「削除した行: 第4条(4 / 12)」)。行は最初のデータの列の文字で言います。
export const describeChangeNavTarget = <T,>(
  target: ChangeTarget,
  position: number,
  total: number,
  rowModel: RowModel<T>,
  orderedColumns: readonly GridColumn<T>[],
  baselineValueOf: (rowKey: GridRowKey, columnKey: string) => unknown,
  texts: DiffViewTexts,
): string => {
  const row = target.kind === 'removed' ? rowModel.getRemovedRow?.(target.row) : rowModel.getRow(target.row);
  if (row == null) {
    return '';
  }
  const firstColumn = orderedColumns[resolveFirstDataColIndex(orderedColumns)];
  const rowText = firstColumn ? formatSavedValueText(firstColumn, row, getCellValue(row, firstColumn), texts) : '';
  const rowLabel = rowText.trim() === '' ? texts.unsavedEmptyValue : rowText;
  const column = target.kind === 'cell' ? orderedColumns[target.col] : undefined;
  if (column === undefined) {
    const change = target.kind === 'removed' ? texts.diffRemovedRow : texts.diffAddedRow;
    return formatLocaleText(texts.diffNavRow, { row: rowLabel, change, position, total });
  }
  const change = describeDiffCell(column, row, baselineValueOf(rowModel.getRowKey(target.row), column.key), texts);
  return formatLocaleText(texts.diffNavCell, { row: rowLabel, column: column.title ?? column.key, change, position, total });
};

// 同じ文字が続くとき(回る所が 1 つ)は後ろに空白を足します(aria-live は同じ文字では読み直さないため)。
export const nextChangeNavAnnouncement = (previous: string | undefined, text: string): string =>
  previous === text ? `${text}\u00a0` : text;