// 追加(1.7.0 / 検索できる選択エディタ): 探し方(寄せ方・並び・一致した所)と一覧の仮想化の計算のテストです。
import { describe, expect, it } from 'vitest';
import type { GridSelectEditorOption } from '../model/gridTypes.unbound';
import {
  findSelectOptionByLabel,
  foldSearchQuery,
  foldSearchText,
  markSelectSearchMatches,
  resolveSelectListWindow,
  revealSelectListRow,
  searchSelectOptions,
  splitSelectSearchText,
} from './selectSearch';

const labels = (results: { option: GridSelectEditorOption }[]) => results.map((result) => result.option.label);

describe('foldSearchText(寄せ方)', () => {
  it('全角と半角・大文字と小文字・ひらがなとカタカナ・空白を区別しない', () => {
    expect(foldSearchQuery('ＡＢＣ abc')).toBe('abcabc');
    expect(foldSearchQuery('ボルト')).toBe('ぼると');
    expect(foldSearchQuery('ﾎﾞﾙﾄ')).toBe('ぼると');
    expect(foldSearchQuery('ﾊﾟﾈﾙ')).toBe('ぱねる');
    expect(foldSearchQuery('大阪 商事')).toBe('大阪商事');
    expect(foldSearchQuery('１２３')).toBe('123');
  });

  it('寄せた 1 字ごとに元の文字の位置を持つ(濁点で 2 字が 1 字・空白は消える)', () => {
    const folded = foldSearchText('ﾎﾞ ﾙ');
    expect(folded.text).toBe('ぼる');
    expect(folded.starts).toEqual([0, 3]);
    expect(folded.ends).toEqual([2, 4]);
  });

  it('長音とダッシュの類はハイフンと同じ(IME をオンのまま打ったコード。実アプリの点検 S1-03)', () => {
    expect(foldSearchQuery('ｂｒｇーｓー６２０４')).toBe('brg-s-6204');
    expect(foldSearchQuery('C‐0005')).toBe('c-0005');
    expect(foldSearchQuery('C−0005')).toBe('c-0005');
    expect(foldSearchQuery('C－0005')).toBe('c-0005');
    expect(foldSearchQuery('ﾎﾞｰﾙ')).toBe(foldSearchQuery('ボール'));
    const options: GridSelectEditorOption[] = [{ value: 'BRG-S-6204', label: 'BRG-S-6204' }];
    expect(labels(searchSelectOptions(options, foldSearchQuery('ｂｒｇーｓー６２０４')))).toEqual(['BRG-S-6204']);
    const [hit] = searchSelectOptions(options, foldSearchQuery('ーｓー'));
    expect(hit?.labelMatch).toEqual([3, 6]);
  });
});

describe('searchSelectOptions(絞り込みと並び)', () => {
  const options: GridSelectEditorOption[] = [
    { value: 'C-001', label: '東京商事', description: 'C-001', searchText: 'とうきょうしょうじ' },
    { value: 'C-002', label: '大阪商事', description: 'C-002', searchText: 'おおさかしょうじ' },
    { value: 'C-003', label: '商事センター', description: 'C-003' },
    { value: 'P-100', label: 'ボルト M6', description: 'P-100' },
  ];

  it('空の文字は全部を元の順で', () => {
    expect(labels(searchSelectOptions(options, ''))).toEqual(['東京商事', '大阪商事', '商事センター', 'ボルト M6']);
  });

  it('先頭が一致する候補を上、途中が一致する候補をその下(それぞれの中は元の順)', () => {
    expect(labels(searchSelectOptions(options, foldSearchQuery('商事')))).toEqual(['商事センター', '東京商事', '大阪商事']);
  });

  it('description / searchText / value でも当たる(どれかの先頭が一致すれば上)', () => {
    expect(labels(searchSelectOptions(options, foldSearchQuery('おおさか')))).toEqual(['大阪商事']);
    expect(labels(searchSelectOptions(options, foldSearchQuery('c-00')))).toEqual(['東京商事', '大阪商事', '商事センター']);
    expect(labels(searchSelectOptions(options, foldSearchQuery('ぼると')))).toEqual(['ボルト M6']);
    expect(labels(searchSelectOptions(options, foldSearchQuery('p100')))).toEqual([]);
    expect(labels(searchSelectOptions(options, foldSearchQuery('100')))).toEqual(['ボルト M6']);
  });

  it('label と description の一致した所を元の文字の位置で返す', () => {
    const [first] = searchSelectOptions(options, foldSearchQuery('ﾎﾞﾙﾄ'));
    expect(first?.labelMatch).toEqual([0, 3]);
    expect(first?.descriptionMatch).toBeNull();
    const [code] = searchSelectOptions(options, foldSearchQuery('001'));
    expect(code?.labelMatch).toBeNull();
    expect(code?.descriptionMatch).toEqual([2, 5]);
  });

  it('打った文字と同じ候補を一番上に(元の順で前にある先頭一致の候補より上。実アプリの点検 S1-01)', () => {
    const codes: GridSelectEditorOption[] = [
      { value: 'A-1000', label: 'A-1000' },
      { value: 'A-100', label: 'A-100' },
      { value: 'XA-100', label: 'XA-100' },
    ];
    expect(labels(searchSelectOptions(codes, foldSearchQuery('a-100')))).toEqual(['A-100', 'A-1000', 'XA-100']);
    const companies: GridSelectEditorOption[] = [
      { value: 'C-0001', label: '東京商事サービス株式会社', searchText: 'とうきょうしょうじさーびす' },
      { value: 'C-0002', label: '東京商事', searchText: 'とうきょうしょうじ' },
    ];
    expect(labels(searchSelectOptions(companies, foldSearchQuery('東京商事')))).toEqual(['東京商事', '東京商事サービス株式会社']);
    expect(labels(searchSelectOptions(companies, foldSearchQuery('とうきょうしょうじ')))).toEqual([
      '東京商事',
      '東京商事サービス株式会社',
    ]);
    // description / value が同じでも上。
    expect(labels(searchSelectOptions(options, foldSearchQuery('c-002')))).toEqual(['大阪商事']);
  });

  it('index は渡した配列の中の位置', () => {
    expect(searchSelectOptions(options, foldSearchQuery('大阪')).map((result) => result.index)).toEqual([1]);
  });
});

describe('markSelectSearchMatches(loadOptions の結果)', () => {
  it('並びと絞り込みはそのままで、一致した所だけ添える', () => {
    const options: GridSelectEditorOption[] = [
      { value: 'b', label: 'beta' },
      { value: 'a', label: 'alpha' },
    ];
    const results = markSelectSearchMatches(options, foldSearchQuery('ph'));
    expect(labels(results)).toEqual(['beta', 'alpha']);
    expect(results.map((result) => result.labelMatch)).toEqual([null, [2, 4]]);
  });
});

describe('findSelectOptionByLabel', () => {
  const options: GridSelectEditorOption[] = [
    { value: 'x', label: 'ボルト' },
    { value: 'y', label: 'ナット' },
  ];
  it('寄せた文字で label と同じ候補を返す(空は無し)', () => {
    expect(findSelectOptionByLabel(options, 'ぼると')?.value).toBe('x');
    expect(findSelectOptionByLabel(options, 'ﾅｯﾄ')?.value).toBe('y');
    expect(findSelectOptionByLabel(options, 'ボル')).toBeUndefined();
    expect(findSelectOptionByLabel(options, '  ')).toBeUndefined();
  });
});

describe('splitSelectSearchText', () => {
  it('一致した所で 3 つまでに分ける', () => {
    expect(splitSelectSearchText('abcdef', [2, 4])).toEqual([
      { text: 'ab', match: false },
      { text: 'cd', match: true },
      { text: 'ef', match: false },
    ]);
    expect(splitSelectSearchText('abc', [0, 3])).toEqual([{ text: 'abc', match: true }]);
    expect(splitSelectSearchText('abc', null)).toEqual([{ text: 'abc', match: false }]);
  });
});

describe('一覧の仮想化', () => {
  it('見えている分と上下の余り', () => {
    expect(resolveSelectListWindow(0, 224, 28, 5000)).toEqual({ start: 0, end: 12 });
    expect(resolveSelectListWindow(28 * 100, 224, 28, 5000)).toEqual({ start: 96, end: 112 });
    expect(resolveSelectListWindow(0, 224, 28, 3)).toEqual({ start: 0, end: 3 });
    expect(resolveSelectListWindow(0, 224, 28, 0)).toEqual({ start: 0, end: 0 });
  });

  it('ハイライトが見える位置(見えていればそのまま)', () => {
    expect(revealSelectListRow(0, 0, 224, 28)).toBe(0);
    expect(revealSelectListRow(8, 0, 224, 28)).toBe(28);
    expect(revealSelectListRow(2, 140, 224, 28)).toBe(56);
    expect(revealSelectListRow(5, 28, 224, 28)).toBe(28);
    expect(revealSelectListRow(-1, 84, 224, 28)).toBe(84);
  });
});