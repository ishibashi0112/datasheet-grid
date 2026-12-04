// 追加(1.13.0 / 差分の表示): 差分の表示の文字(logic/diffView)と変更を回る所(logic/changeNavigation)のテストです。
import { describe, expect, it } from 'vitest';
import { describeChangeNavTarget, describeDiffCell, formatDiffOriginalText, formatDiffSummaryParts, nextChangeNavAnnouncement } from './diffView';
import { collectChangeTargets, resolveChangeNavOrigin, resolveChangeTargetIndex, type ChangeTarget } from './changeNavigation';
import { DEFAULT_GRID_LOCALE_TEXT } from './localeText';
import { DEFAULT_CHANGE_TRACKING_LOCALE_TEXT, DEFAULT_DIFF_VIEW_LOCALE_TEXT } from './localeTextFeatures';
import { localeTextEn } from '../locales/en';
import type { GridColumn, GridRowKey, RowModel } from '../model/gridTypes.unbound';

type Row = { id: string; a: number; b: string; ok: boolean };

const columns: GridColumn<Row>[] = [
  { key: 'a', title: 'A', width: 100, valueFormatter: ({ value }) => `${String(value)} 円` },
  { key: 'b', title: 'B', width: 100 },
  { key: 'ok', title: 'OK', width: 100, editor: { type: 'checkbox' } },
];
const texts = { ...DEFAULT_GRID_LOCALE_TEXT, ...DEFAULT_CHANGE_TRACKING_LOCALE_TEXT, ...DEFAULT_DIFF_VIEW_LOCALE_TEXT };
const textsEn = { ...texts, ...localeTextEn };
const row: Row = { id: 'r1', a: 5, b: 'x', ok: true };

describe('diffView の文字', () => {
  it('変更のセルの説明は baseline の値を列の書式で(空は「(空)」)', () => {
    expect(describeDiffCell(columns[0] as GridColumn<Row>, row, 3, texts)).toBe('変更(前: 3 円)');
    expect(describeDiffCell(columns[1] as GridColumn<Row>, row, '', texts)).toBe('変更(前: (空))');
    expect(describeDiffCell(columns[2] as GridColumn<Row>, row, false, texts)).toBe('変更(前: オフ)');
    expect(describeDiffCell(columns[1] as GridColumn<Row>, row, 'y', textsEn)).toBe('Changed (was y)');
  });

  it('セルに並べる前の値(showOriginal)', () => {
    expect(formatDiffOriginalText(columns[0] as GridColumn<Row>, row, 3, texts)).toBe('3 円');
    expect(formatDiffOriginalText(columns[1] as GridColumn<Row>, row, null, texts)).toBe('(空)');
    expect(formatDiffOriginalText(columns[1] as GridColumn<Row>, row, '  ', textsEn)).toBe('(empty)');
  });

  it('下部バーの件数は 0 件も出す・比べている途中は null', () => {
    expect(formatDiffSummaryParts({ rowCount: 2, cellCount: 3, addedCount: 1, removedCount: 0 }, true, texts)).toEqual([
      { kind: 'added', text: '追加 1 行' },
      { kind: 'removed', text: '削除 0 行' },
      { kind: 'changed', text: '変更 3 セル(2 行)' },
    ]);
    expect(formatDiffSummaryParts({ rowCount: 0, cellCount: 0 }, true, textsEn)?.map((part) => part.text)).toEqual([
      '0 rows added',
      '0 rows removed',
      '0 cells changed (0 rows)',
    ]);
    expect(formatDiffSummaryParts({ rowCount: 1, cellCount: 1 }, false, texts)).toBeNull();
  });
});

// 表示の行: 0 データ(a を変更)/ 1 削除 / 2 データ(変更なし)/ 3 ラベル / 4 追加 / 5 データ(a と ok を変更)
type ViewRow = { kind: 'data' | 'removed' | 'label' | 'added'; key: GridRowKey; row?: Row };
const view: ViewRow[] = [
  { kind: 'data', key: 'k0', row: { id: 'k0', a: 9, b: 'x', ok: true } },
  { kind: 'removed', key: 'k1', row: { id: 'k1', a: 1, b: 'y', ok: false } },
  { kind: 'data', key: 'k2', row: { id: 'k2', a: 1, b: 'z', ok: false } },
  { kind: 'label', key: 'label-1' },
  { kind: 'added', key: 'k4', row: { id: 'k4', a: 1, b: 'n', ok: false } },
  { kind: 'data', key: 'k5', row: { id: 'k5', a: 2, b: 'w', ok: false } },
];
const rowModel: RowModel<Row> = {
  getRowCount: () => view.length,
  getRow: (index) => (view[index]?.kind === 'removed' || view[index]?.kind === 'label' ? undefined : view[index]?.row),
  getRowKey: (index) => view[index]?.key as GridRowKey,
  getSourceIndex: (index) => index,
  getLabelRow: (index) =>
    view[index]?.kind === 'label' || view[index]?.kind === 'removed' ? { kind: 'label', key: view[index]?.key as GridRowKey } : undefined,
  getRemovedRow: (index) => (view[index]?.kind === 'removed' ? view[index]?.row : undefined),
} as RowModel<Row>;
const saved = new Map<GridRowKey, Map<string, unknown>>([
  ['k0', new Map([['a', 1]])],
  ['k5', new Map<string, unknown>([['ok', true], ['a', 1]])],
]);
const source = {
  getUnsavedCells: (key: GridRowKey) => saved.get(key),
  isAddedRow: (key: GridRowKey) => key === 'k4',
};

describe('changeNavigation', () => {
  it('表示の順に変更のセル(行の中は列の順)・削除の行・追加の行を集める。ラベル行と変更の無い行は飛ばす', () => {
    expect(collectChangeTargets(rowModel, columns, source)).toEqual<ChangeTarget[]>([
      { row: 0, col: 0, kind: 'cell' },
      { row: 1, col: -1, kind: 'removed' },
      { row: 4, col: -1, kind: 'added' },
      { row: 5, col: 0, kind: 'cell' },
      { row: 5, col: 2, kind: 'cell' },
    ]);
    // 今の値が保存済みの値へ戻ったセルは数えない。
    const back = new Map<GridRowKey, Map<string, unknown>>([['k0', new Map([['a', 9]])]]);
    expect(collectChangeTargets(rowModel, columns, { ...source, getUnsavedCells: (key) => back.get(key) }).map((t) => t.row)).toEqual([1, 4]);
  });

  it('次 / 前は今の所より後 / 前の最初の所。端では反対の端へ', () => {
    const targets = collectChangeTargets(rowModel, columns, source);
    expect(resolveChangeTargetIndex(targets, null, 1)).toBe(0);
    expect(resolveChangeTargetIndex(targets, null, -1)).toBe(4);
    // 行 0 の列 1(変更の無いセル)から: 次は削除の行、前は行 0 の列 0。
    expect(resolveChangeTargetIndex(targets, { row: 0, col: 1 }, 1)).toBe(1);
    expect(resolveChangeTargetIndex(targets, { row: 0, col: 1 }, -1)).toBe(0);
    // 削除の行(col -1)にいるとき: 次は追加の行。
    expect(resolveChangeTargetIndex(targets, { row: 1, col: -1 }, 1)).toBe(2);
    // 追加の行にいて前へ: 削除の行。
    expect(resolveChangeTargetIndex(targets, { row: 4, col: -1 }, -1)).toBe(1);
    // 追加の行のセル(列 1)にいて次へ: 行 5 の列 0。
    expect(resolveChangeTargetIndex(targets, { row: 4, col: 1 }, 1)).toBe(3);
    // 最後の所から次へ = 最初へ、最初の所から前へ = 最後へ。
    expect(resolveChangeTargetIndex(targets, { row: 5, col: 2 }, 1)).toBe(0);
    expect(resolveChangeTargetIndex(targets, { row: 0, col: 0 }, -1)).toBe(4);
    expect(resolveChangeTargetIndex([], { row: 0, col: 0 }, 1)).toBe(-1);
  });
});

// 追加(1.13.0 の実アプリでの点検 RD4-02 / RD3-05 / RD5-07)
describe('変更を回った先の読み上げと、削除の行の後の起点', () => {
  const rows: Row[] = [
    { id: 'r1', a: 5, b: '第1条', ok: true },
    { id: 'r2', a: 7, b: '第2条', ok: false },
  ];
  const removed: Row = { id: 'r9', a: 1, b: '第4条', ok: true };
  // 0: r1 / 1: 削除の行 r9 / 2: r2
  const model: RowModel<Row> = {
    getRowCount: () => 3,
    getRow: (index) => (index === 0 ? rows[0] : index === 2 ? rows[1] : undefined) as Row,
    getSourceIndex: (index) => (index === 0 ? 0 : index === 2 ? 1 : undefined) as number,
    getRowKey: (index) => (index === 0 ? 'r1' : index === 2 ? 'r2' : 'r9'),
    getLabelRow: (index) => (index === 1 ? { key: 'r9', label: '' } : undefined) as never,
    getRemovedRow: (index) => (index === 1 ? removed : undefined),
  };
  const ordered = [columns[1]!, columns[0]!, columns[2]!];
  const baselineOf = (rowKey: GridRowKey, columnKey: string) => (rowKey === 'r1' && columnKey === 'a' ? 3 : undefined);

  it('変更のセル・追加の行・削除の行を、行の最初のデータの列の文字で言う', () => {
    expect(describeChangeNavTarget({ row: 0, col: 1, kind: 'cell' }, 3, 12, model, ordered, baselineOf, texts)).toBe(
      '第1条 の A: 変更(前: 3 円)(3 / 12)',
    );
    expect(describeChangeNavTarget({ row: 2, col: -1, kind: 'added' }, 4, 12, model, ordered, baselineOf, texts)).toBe(
      '追加した行: 第2条(4 / 12)',
    );
    expect(describeChangeNavTarget({ row: 1, col: -1, kind: 'removed' }, 5, 12, model, ordered, baselineOf, texts)).toBe(
      '削除した行: 第4条(5 / 12)',
    );
    expect(describeChangeNavTarget({ row: 1, col: -1, kind: 'removed' }, 1, 2, model, ordered, baselineOf, textsEn)).toBe(
      'Removed row: 第4条 (1 of 2)',
    );
  });

  it('同じ文字が続くときは後ろに空白を足して読み直させる', () => {
    expect(nextChangeNavAnnouncement(undefined, 'a')).toBe('a');
    expect(nextChangeNavAnnouncement('a', 'a')).toBe('a\u00a0');
    expect(nextChangeNavAnnouncement('a\u00a0', 'a')).toBe('a');
  });

  it('削除の行に印があってアクティブセルが印を付けたときのままなら、↑ ↓ の起点はその行', () => {
    const active = { row: 0, col: 1 };
    expect(resolveChangeNavOrigin({ changeNavRowKey: 'r9', changeNavActiveCell: active }, active, model)).toBe(1);
    // アクティブセルを動かした後は今のアクティブセルから。
    expect(resolveChangeNavOrigin({ changeNavRowKey: 'r9', changeNavActiveCell: active }, { row: 2, col: 1 }, model)).toBeNull();
    expect(resolveChangeNavOrigin({ changeNavRowKey: null }, active, model)).toBeNull();
  });
});