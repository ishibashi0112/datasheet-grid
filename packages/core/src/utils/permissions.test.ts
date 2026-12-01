import { afterEach, describe, expect, it, vi } from 'vitest';

import type { GridColumn } from '../model/gridTypes.unbound';
import { createCellWriteDraft, setCellValue, writeCellValue } from './permissions';

type Row = { first: string; last: string; price?: number };

describe('setCellValue の計算列への書き込みの開発時の警告(dogfood DD-05)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('getValue だけの列へ書くと、行に無いプロパティが足されることを列ごとに 1 回だけ知らせる', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const column: GridColumn<Row> = {
      key: 'fullNameDd05',
      width: 120,
      title: '氏名',
      getValue: (row) => `${row.last} ${row.first}`,
    };
    const row: Row = { first: '太郎', last: '山田' };

    const next = setCellValue(row, column, '佐藤 花子');
    setCellValue(next, column, '鈴木 一郎');
    setCellValue(row, column, '高橋 次郎');

    // 書き込み自体は従来どおり(key の浅いコピー)。
    expect(next).toEqual({ first: '太郎', last: '山田', fullNameDd05: '佐藤 花子' });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain('`fullNameDd05`');
    expect(String(warn.mock.calls[0]?.[0])).toContain('setValue');
  });

  it('行に key のプロパティがある列(getValue で読み方だけ変える列)と setValue のある列は知らせない', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const readsOwnKey: GridColumn<Row> = {
      key: 'price',
      width: 120,
      title: '単価',
      getValue: (row) => row.price ?? 0,
    };
    const withSetter: GridColumn<Row> = {
      key: 'fullNameWithSetterDd05',
      width: 120,
      title: '氏名',
      getValue: (row) => `${row.last} ${row.first}`,
      setValue: (row, value) => {
        const [last = '', first = ''] = String(value).split(' ');
        return { ...row, last, first };
      },
    };
    const plain: GridColumn<Row> = { key: 'plainDd05', title: '素の列', width: 120 };

    expect(setCellValue({ first: 'a', last: 'b', price: 1 }, readsOwnKey, 2)).toEqual({ first: 'a', last: 'b', price: 2 });
    expect(setCellValue({ first: 'a', last: 'b' }, withSetter, '佐藤 花子')).toEqual({ first: '花子', last: '佐藤' });
    setCellValue({ first: 'a', last: 'b' }, plain, 'x');

    expect(warn).not.toHaveBeenCalled();
  });
});

// 追加(1.8.0 の実アプリでの点検 C6-01 / C6-07): 1 行へ続けて書く下書き。
describe('writeCellValue(1 行へ続けて書く)', () => {
  type Wide = Record<string, unknown> & { id: number };
  const keyColumn = (key: string): GridColumn<Wide> => ({ key, title: key, width: 80 });

  it('key の列は行を 1 回だけ写して書き足し、元の行は変えない', () => {
    const row: Wide = { id: 1, a: 1, b: 2, c: 3 };
    const draft = createCellWriteDraft(row);
    writeCellValue(draft, keyColumn('a'), 10);
    const firstCopy = draft.row;
    writeCellValue(draft, keyColumn('b'), 20);
    expect(draft.row).toBe(firstCopy);
    expect(draft.row).toEqual({ id: 1, a: 10, b: 20, c: 3 });
    expect(row).toEqual({ id: 1, a: 1, b: 2, c: 3 });
  });

  it('setValue の列は利用側の関数を通し、続く key の列は写し直す(setValue が返した行を変えない)', () => {
    const row: Wide = { id: 1, a: 1, b: 2 };
    const fromSetValue: Wide[] = [];
    const setValueColumn: GridColumn<Wide> = {
      key: 'b',
      title: 'b',
      width: 80,
      getValue: (r) => r.b,
      setValue: (r, value) => {
        const next = { ...r, b: value };
        fromSetValue.push(next);
        return next;
      },
    };
    const draft = createCellWriteDraft(row);
    writeCellValue(draft, keyColumn('a'), 10);
    writeCellValue(draft, setValueColumn, 20);
    expect(draft.row).toBe(fromSetValue[0]);
    writeCellValue(draft, keyColumn('c'), 30);
    expect(draft.row).not.toBe(fromSetValue[0]);
    expect(fromSetValue[0]).toEqual({ id: 1, a: 10, b: 20 });
    expect(draft.row).toEqual({ id: 1, a: 10, b: 20, c: 30 });
  });

  it('書かなければ元の行のまま', () => {
    const row: Wide = { id: 1 };
    expect(createCellWriteDraft(row).row).toBe(row);
  });
});