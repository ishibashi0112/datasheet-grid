// 追加(1.12.0 / 検索と置換): 1 つのセルの置換の決まりのテストです。
import { describe, expect, it } from 'vitest';
import { replaceTextRanges, resolveCellReplacement, type ResolveCellReplacementParams } from './findReplace';
import { findRangesInCell, resolveFindCellText } from './find';
import type { GridColumn } from '../model/gridTypes.unbound';

type Row = { name: unknown; origin: string; price: number; tags?: string[] };

const ORIGINS = [
  { value: 'osaka', label: '大阪倉庫' },
  { value: 'kansai', label: '関西倉庫' },
];

// 検索と同じ文字と当たりで決めます(コントローラと同じ手順)。
const decide = (column: GridColumn<Row>, row: Row, query: string, replacement: string, extra?: Partial<ResolveCellReplacementParams<Row>>) => {
  const text = resolveFindCellText(column, row);
  const ranges = findRangesInCell(column, row, text, query, false);
  return resolveCellReplacement({ column, row, text, ranges, replacement, editable: true, ...extra });
};

const base: Row = { name: '大阪限定 たこ焼き 大阪', origin: 'osaka', price: 480 };

describe('replaceTextRanges', () => {
  it('前から順の範囲を置き換える', () => {
    expect(replaceTextRanges('abcabc', [{ start: 0, length: 1 }, { start: 3, length: 1 }], 'XY')).toBe('XYbcXYbc');
    expect(replaceTextRanges('abc', [], 'X')).toBe('abc');
    expect(replaceTextRanges('abc', [{ start: 1, length: 1 }], '')).toBe('ac');
  });
});

describe('resolveCellReplacement', () => {
  it('当たりが無ければ null', () => {
    expect(decide({ key: 'name', title: '品名', width: 100 }, base, '東京', '関西')).toBeNull();
  });

  it('文字の列はセルの当たりをすべて置き換え、数を返す', () => {
    expect(decide({ key: 'name', title: '品名', width: 100 }, base, '大阪', '関西')).toEqual({ action: 'write', value: '関西限定 たこ焼き 関西', count: 2 });
  });

  it('大文字と小文字は検索と同じく区別しない(当たりの範囲で置き換える)', () => {
    const row = { ...base, name: 'Alpha alpha' };
    expect(decide({ key: 'name', title: '名', width: 100 }, row, 'ALPHA', 'beta')).toEqual({ action: 'write', value: 'beta beta', count: 2 });
  });

  it('書けないセルは readOnly で飛ばす', () => {
    expect(decide({ key: 'name', title: '品名', width: 100 }, base, '大阪', '関西', { editable: false })).toEqual({ action: 'skip', reason: 'readOnly', count: 2 });
  });

  it('値が文字でない・表示を書き換えた文字の列は unsupported', () => {
    expect(decide({ key: 'name', title: '品名', width: 100 }, { ...base, name: 12 }, '12', '13')).toMatchObject({ action: 'skip', reason: 'unsupported' });
    const formatted: GridColumn<Row> = { key: 'name', title: '品名', width: 100, valueFormatter: ({ value }) => `【${String(value)}】` };
    expect(decide(formatted, base, '大阪', '関西')).toMatchObject({ action: 'skip', reason: 'unsupported', count: 2 });
  });

  it('計算の列(getValue だけ)は unsupported、setValue があれば書く', () => {
    const computed: GridColumn<Row> = { key: 'label', title: '名', width: 100, getValue: (row) => String(row.name) };
    expect(decide(computed, base, '大阪', '関西')).toMatchObject({ action: 'skip', reason: 'unsupported' });
    const settable: GridColumn<Row> = { ...computed, setValue: (row, value) => ({ ...row, name: value }) };
    expect(decide(settable, base, '大阪', '関西')).toMatchObject({ action: 'write', value: '関西限定 たこ焼き 関西' });
  });

  it('数値・日付・チェックボックス・自作・複数選択の列は unsupported', () => {
    const number: GridColumn<Row> = { key: 'price', title: '単価', width: 100, editor: { type: 'number' } };
    expect(decide(number, base, '48', '58')).toMatchObject({ action: 'skip', reason: 'unsupported' });
    const date: GridColumn<Row> = { key: 'name', title: '日', width: 100, editor: { type: 'date' } };
    expect(decide(date, { ...base, name: '2026-12-03' }, '12', '11')).toMatchObject({ action: 'skip', reason: 'unsupported' });
    const custom: GridColumn<Row> = { key: 'name', title: '名', width: 100, editor: { type: 'custom', render: () => null } };
    expect(decide(custom, base, '大阪', '関西')).toMatchObject({ action: 'skip', reason: 'unsupported' });
    const multi: GridColumn<Row> = { key: 'tags', title: '産地', width: 100, editor: { type: 'select', multiple: true, options: ORIGINS } };
    expect(decide(multi, { ...base, tags: ['osaka'] }, '大阪', '関西')).toMatchObject({ action: 'skip', reason: 'unsupported' });
  });

  it('選択の列は名前を置き換え、候補の名前になれば値を書く', () => {
    const select: GridColumn<Row> = {
      key: 'origin',
      title: '出荷元',
      width: 100,
      editor: { type: 'select', options: ORIGINS },
      valueFormatter: ({ value }) => ORIGINS.find((o) => o.value === value)?.label ?? String(value),
    };
    expect(decide(select, base, '大阪', '関西')).toEqual({ action: 'write', value: 'kansai', count: 1 });
    // 候補に無い名前になるなら飛ばす。
    expect(decide(select, base, '倉庫', 'センター')).toEqual({ action: 'skip', reason: 'notOption', count: 1 });
    // valueFormatter の無い列は値の文字を置き換え、結果が候補の値なら書く。
    const plain: GridColumn<Row> = { key: 'origin', title: '出荷元', width: 100, editor: { type: 'select', options: ORIGINS } };
    expect(decide(plain, base, 'osaka', 'kansai')).toEqual({ action: 'write', value: 'kansai', count: 1 });
    // 名前でも値でもない文字を出している列は書かない。
    const other: GridColumn<Row> = { ...plain, valueFormatter: ({ value }) => `${String(value)} 便` };
    expect(decide(other, base, 'osaka', 'kansai')).toMatchObject({ action: 'skip', reason: 'unsupported' });
  });

  it('選択の列の allowFreeText は候補に無い文字も書く', () => {
    const free: GridColumn<Row> = { key: 'origin', title: '出荷元', width: 100, editor: { type: 'select', options: ORIGINS, allowFreeText: true } };
    expect(decide(free, base, 'osaka', 'nagoya')).toEqual({ action: 'write', value: 'nagoya', count: 1 });
  });

  it('行ごとのエディタ(editorForRow)はその行のエディタで決める', () => {
    const perRow: GridColumn<Row> = {
      key: 'name',
      title: '値',
      width: 100,
      editorForRow: (row) => (row.price > 100 ? { type: 'number' } : undefined),
    };
    expect(decide(perRow, base, '大阪', '関西')).toMatchObject({ action: 'skip', reason: 'unsupported' });
    expect(decide(perRow, { ...base, price: 1 }, '大阪', '関西')).toMatchObject({ action: 'write' });
  });

  it('parseClipboardValue は貼り付けと同じく通す', () => {
    const upper: GridColumn<Row> = { key: 'name', title: '名', width: 100, parseClipboardValue: (raw) => raw.toUpperCase() };
    expect(decide(upper, { ...base, name: 'abc' }, 'b', 'x')).toEqual({ action: 'write', value: 'AXC', count: 1 });
  });

  it("validationMode: 'reject' で断られる値は invalid で飛ばす(mark は書く)", () => {
    const reject: GridColumn<Row> = {
      key: 'name',
      title: '品名',
      width: 100,
      validationMode: 'reject',
      validate: ({ value }) => (typeof value === 'string' && value.length > 14 ? '14 文字まで' : true),
    };
    expect(decide(reject, base, '大阪', '関西エリア')).toEqual({ action: 'skip', reason: 'invalid', count: 2, message: '14 文字まで' });
    expect(decide({ ...reject, validationMode: 'mark' }, base, '大阪', '関西エリア')).toMatchObject({ action: 'write' });
  });
});