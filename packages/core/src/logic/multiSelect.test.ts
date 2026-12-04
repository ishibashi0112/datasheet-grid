// 追加(1.11.0 / 複数選択): select エディタの `multiple: true` の値の扱い(値の形・並び・比べ方・文字・貼り付け・列フィルター・
//   グローバルフィルター・コピー・確定・チップ・開発時の警告)を固定します。
import { describe, expect, it } from 'vitest';
import type { GridColumn, GridSelectEditorOption } from '../model/gridTypes.unbound';
import {
  describeMultiSelectColumnProblems,
  formatMultiSelectCellText,
  formatMultiSelectText,
  isSameCellValue,
  isSameMultiSelectValue,
  orderMultiSelectValues,
  parseMultiSelectText,
  resolveMultiSelectChipLabels,
  resolveMultiSelectFilterOptions,
  splitRangesByChips,
  toFilterMembershipKeys,
  toMultiSelectValues,
} from './multiSelect';
import { createSourceOrder, filterOrderByColumns, filterOrderByGlobalText, toGlobalFilterColumns } from './filtering';
import { collectSelectOptions } from './selectOptions';
import { isUnchangedEditorCommit, parseCommittedValue, resolveCellParser } from './editorValues';
import { formatCellClipboardText } from './selectLabels';
import { formatCellText } from './cellText';

type Row = { id: number; skills: unknown; plain?: string };

const options: GridSelectEditorOption[] = [
  { value: 'ts', label: 'TypeScript' },
  { value: 'go', label: 'Go' },
  { value: 'rs', label: 'Rust' },
  { value: 'ab', label: 'A、B 両方' },
];

const multi = (extra: Record<string, unknown> = {}): GridColumn<Row> => ({
  key: 'skills',
  title: 'スキル',
  width: 200,
  editable: true,
  editor: { type: 'select', multiple: true, options, ...extra } as GridColumn<Row>['editor'],
});

const asArray = (order: ArrayLike<number>) => Array.from(order);

describe('値の形と並び', () => {
  it('null / undefined / 空文字は []、配列でない値 1 つは [その文字]、空の要素は外す', () => {
    expect(toMultiSelectValues(null)).toEqual([]);
    expect(toMultiSelectValues(undefined)).toEqual([]);
    expect(toMultiSelectValues('')).toEqual([]);
    expect(toMultiSelectValues('go')).toEqual(['go']);
    expect(toMultiSelectValues(['ts', '', null, 3])).toEqual(['ts', '3']);
    const clean = ['ts', 'go'];
    expect(toMultiSelectValues(clean)).toBe(clean);
  });

  it('候補の並びの順にそろえ、候補に無い値は後ろに元の順で残し、同じ値は 1 つに', () => {
    expect(orderMultiSelectValues(['rs', 'x', 'ts', 'rs', 'y'], options)).toEqual(['ts', 'rs', 'x', 'y']);
  });

  it('中身で比べる(並びの違い・null と [] は同じ)。複数選択でない列は Object.is', () => {
    expect(isSameMultiSelectValue(['ts', 'go'], ['go', 'ts'])).toBe(true);
    expect(isSameMultiSelectValue(null, [])).toBe(true);
    expect(isSameMultiSelectValue(['ts'], ['ts', 'go'])).toBe(false);
    const row: Row = { id: 1, skills: [] };
    expect(isSameCellValue(multi(), row, ['ts', 'go'], ['go', 'ts'])).toBe(true);
    expect(isSameCellValue({ key: 'skills', width: 100 }, row, ['ts'], ['ts'])).toBe(false);
  });
});

describe('文字', () => {
  const row: Row = { id: 1, skills: ['rs', 'ts'] };

  it('画面は名前を区切りでつなぎ(候補の順)、コピーは値(clipboard: label の列は名前)', () => {
    expect(formatMultiSelectText(['rs', 'ts'], options)).toBe('TypeScript、Rust');
    expect(formatMultiSelectText(['rs', 'zz'], options, ', ')).toBe('Rust, zz');
    expect(formatCellText(multi(), row.skills, row)).toBe('TypeScript、Rust');
    expect(formatCellText(multi(), row.skills, row, ', ')).toBe('TypeScript, Rust');
    expect(formatCellClipboardText(multi(), row.skills, row)).toBe('ts、rs');
    expect(formatCellClipboardText(multi({ clipboard: 'label' }), row.skills, row, ', ')).toBe('TypeScript, Rust');
    expect(formatMultiSelectCellText({ type: 'text' }, ['a'], row, undefined, 'display')).toBeUndefined();
  });

  it('セルのチップの名前と、検索のヒットの範囲のチップごとの分け方', () => {
    expect(resolveMultiSelectChipLabels(multi().editor, ['rs', 'x', 'ts'], row)).toEqual(['TypeScript', 'Rust', 'x']);
    expect(resolveMultiSelectChipLabels({ type: 'select', options }, ['ts'], row)).toBeUndefined();
    // 'TypeScript、Rust' の中の 'pt'(7〜8)と、区切りをまたぐ 'ipt、R'(7〜12)
    const ranges = [
      { start: 6, length: 2, matchIndex: 0 },
      { start: 7, length: 5, matchIndex: 1 },
    ];
    expect(splitRangesByChips(['TypeScript', 'Rust'], 1, ranges)).toEqual([
      [
        { start: 6, length: 2, matchIndex: 0 },
        { start: 7, length: 3, matchIndex: 1 },
      ],
      [{ start: 0, length: 1, matchIndex: 1 }],
    ]);
  });
});

describe('貼り付けと確定', () => {
  const row: Row = { id: 1, skills: [] };

  it('区切りで分けて値か名前に当て、当たらない文字はそのまま。並びは候補の順', () => {
    expect(parseMultiSelectText('Rust、ts', options)).toEqual(['ts', 'rs']);
    expect(parseMultiSelectText('go, Rust,，new', options)).toEqual(['go', 'rs', 'new']);
    expect(parseMultiSelectText('  ', options)).toEqual([]);
    // 名前に区切りの文字が入っていても、文字全体が名前と同じならその候補。
    expect(parseMultiSelectText('A、B 両方', options)).toEqual(['ab']);
    // 英語の区切り「, 」(前後の空白は外す)。
    expect(parseMultiSelectText('Go, Rust', options, ', ')).toEqual(['go', 'rs']);
  });

  it('区切りの文字を含む候補は、続く文字をつないで当てる(1.11.0 / レビュー EA-3)', () => {
    // コピーした文字(値は「、」でつなぐ)を貼り直すと同じ値。
    expect(parseMultiSelectText('ts、A、B 両方、rs', options)).toEqual(['ts', 'rs', 'ab']);
    expect(parseMultiSelectText('A、B 両方、Go', options, undefined, true)).toEqual(['go', 'ab']);
    // 値に区切りが入る候補(長いものから当てる)。
    const comma: GridSelectEditorOption[] = [
      { value: 'tokyo,hq', label: '東京本社' },
      { value: 'tokyo', label: '東京' },
      { value: 'hq', label: '本社' },
    ];
    expect(parseMultiSelectText('tokyo,hq', comma)).toEqual(['tokyo,hq']);
    expect(parseMultiSelectText('hq, tokyo,hq', comma)).toEqual(['tokyo,hq', 'hq']);
    // つなぐのは元の区切り(「、」でつないだ文字は別の 2 つ)。
    expect(parseMultiSelectText('tokyo、hq', comma)).toEqual(['tokyo', 'hq']);
    // 当たらなければ 1 つずつ。
    expect(parseMultiSelectText('A、Go', options)).toEqual(['go', 'A']);
  });

  it('値を先に見て、clipboard: label の列は名前を先に見る(1.11.0 / レビュー EA-7)', () => {
    const swapped: GridSelectEditorOption[] = [
      { value: 'Go', label: 'Rust' },
      { value: 'Rust', label: 'Go' },
    ];
    expect(parseMultiSelectText('Go', swapped)).toEqual(['Go']);
    expect(parseMultiSelectText('Go', swapped, undefined, true)).toEqual(['Rust']);
  });

  it('列の既定のパーサ(貼り付け)と、確定した文字の読み方', () => {
    expect(resolveCellParser(multi())('Rust、Go', row)).toEqual(['go', 'rs']);
    expect(resolveCellParser(multi(), ' / ')('Rust / Go', row)).toEqual(['go', 'rs']);
    expect(parseCommittedValue(multi(), 'ts,go', row)).toEqual(['ts', 'go']);
    expect(parseCommittedValue(multi(), ['go'], row)).toEqual(['go']);
  });

  it('何も変えない確定は書かない(中身で比べる。文字の入力欄の確定も読んだ値で)', () => {
    expect(isUnchangedEditorCommit(multi(), ['ts', 'go'], ['go', 'ts'], row)).toBe(true);
    expect(isUnchangedEditorCommit(multi(), null, [], row)).toBe(true);
    expect(isUnchangedEditorCommit(multi(), ['ts'], 'ts', row)).toBe(true);
    expect(isUnchangedEditorCommit(multi(), ['ts'], ['ts', 'go'], row)).toBe(false);
  });
});

describe('列フィルターとグローバルフィルター', () => {
  const rows: Row[] = [
    { id: 1, skills: ['ts', 'go'] },
    { id: 2, skills: ['rs'] },
    { id: 3, skills: [] },
    { id: 4, skills: null },
    { id: 5, skills: ['go'] },
  ];
  const order = createSourceOrder(rows.length);

  it('値の一覧は要素ごとに集め、候補の順・(空白)は最後', () => {
    const entries = collectSelectOptions(rows.length, (index) => rows[index]!.skills, false, options);
    expect(entries.map((entry) => entry.value)).toEqual(['ts', 'go', 'rs', '']);
    expect(entries.map((entry) => entry.label).slice(0, 3)).toEqual(['TypeScript', 'Go', 'Rust']);
  });

  it('値の一覧の条件は「どれかを含む」行を残す(除くは、どれかが外れた値を持つ行)', () => {
    const column = { ...multi(), filterType: 'set' as const };
    expect(asArray(filterOrderByColumns(rows, order, [column], { skills: { kind: 'set', values: ['go'] } }))).toEqual([0, 4]);
    expect(asArray(filterOrderByColumns(rows, order, [column], { skills: { kind: 'set', values: [''] } }))).toEqual([2, 3]);
    expect(
      asArray(filterOrderByColumns(rows, order, [column], { skills: { kind: 'set', mode: 'exclude', values: ['go', 'ts'] } })),
    ).toEqual([1, 2, 3]);
  });

  it('文字の条件は値ごとの名前と値で比べ、どれかが当たれば残す(1.11.0 / レビュー EB-3)', () => {
    const column = { ...multi(), filterType: 'textSet' as const };
    const condition = (mode: 'contains' | 'equals' | 'startsWith' | 'endsWith' | 'blank' | 'notBlank', value = '') =>
      asArray(
        filterOrderByColumns(rows, order, [column], {
          skills: { kind: 'textSet', condition: mode === 'blank' || mode === 'notBlank' ? { mode } : { mode, value }, set: null },
        }),
      );
    expect(condition('contains', 'type')).toEqual([0]);
    expect(condition('equals', 'go')).toEqual([0, 4]);
    expect(condition('startsWith', 'ru')).toEqual([1]);
    expect(condition('endsWith', 'script')).toEqual([0]);
    expect(condition('blank')).toEqual([2, 3]);
    expect(condition('notBlank')).toEqual([0, 1, 4]);
    // filterType: 'text' も同じ。
    const text = { ...multi(), filterType: 'text' as const };
    expect(asArray(filterOrderByColumns(rows, order, [text], { skills: { kind: 'text', value: 'rust' } }))).toEqual([1]);
  });

  it('select の条件は、その値を含む行', () => {
    const column = { ...multi(), filterType: 'select' as const };
    expect(asArray(filterOrderByColumns(rows, order, [column], { skills: { kind: 'select', value: 'rs' } }))).toEqual([1]);
  });

  it('グローバルフィルターは値と名前の両方に当たり、値どうしの境目はまたがない', () => {
    const columns = toGlobalFilterColumns([multi()], undefined);
    expect(asArray(filterOrderByGlobalText(rows, order, columns, 'rust'))).toEqual([1]);
    expect(asArray(filterOrderByGlobalText(rows, order, columns, 'go'))).toEqual([0, 4]);
    expect(asArray(filterOrderByGlobalText(rows, order, columns, 'tsgo'))).toEqual([]);
    // 複数選択の列が無ければ同じ配列のまま。
    const plain: GridColumn<Row>[] = [{ key: 'plain', width: 100 }];
    expect(toGlobalFilterColumns(plain, undefined)).toBe(plain);
  });

  it('値の一覧の候補と照合のキー', () => {
    expect(resolveMultiSelectFilterOptions(multi())).toBe(options);
    expect(resolveMultiSelectFilterOptions({ key: 'plain', width: 100 })).toBeUndefined();
    expect(toFilterMembershipKeys(['ts', 'go'])).toEqual(['ts', 'go']);
    expect(toFilterMembershipKeys([])).toEqual(['']);
    expect(toFilterMembershipKeys('ts')).toBeNull();
  });
});

describe('開発時の警告', () => {
  it('allowFreeText / fillRow / rowGroup を名指しする', () => {
    const problems = describeMultiSelectColumnProblems<Row>([
      { ...multi({ allowFreeText: true, fillRow: () => ({}) }), rowGroup: true },
      { key: 'plain', width: 100, editor: { type: 'select', options, allowFreeText: true } },
    ]);
    expect(problems.map((problem) => problem.id)).toEqual([
      'multiSelect:allowFreeText:skills',
      'multiSelect:fillRow:skills',
      'multiSelect:rowGroup:skills',
    ]);
    expect(problems[0]!.message).toContain('\n[SpreadsheetGrid] Column "skills"');
  });
});

// 追加(1.13.0 の実アプリでの点検 RD2-01)
describe('isSameCellValue の Date', () => {
  it('Date は時刻で比べる', () => {
    const column = { key: 'at', title: 'at', width: 100 };
    expect(isSameCellValue(column, undefined, new Date(0), new Date(0))).toBe(true);
    expect(isSameCellValue(column, undefined, new Date(0), new Date(1))).toBe(false);
    expect(isSameCellValue(column, undefined, new Date(Number.NaN), new Date(Number.NaN))).toBe(true);
    expect(isSameCellValue(column, undefined, new Date(0), 0)).toBe(false);
  });
});