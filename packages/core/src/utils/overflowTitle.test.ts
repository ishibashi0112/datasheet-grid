// 追加(1.7.0 / 実アプリの点検 S1-02・S4-01・S5-05): select エディタの一覧の候補が切れているときだけ全文を title に出す。
// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { revealOverflowTitle } from './overflowTitle';

const part = (text: string, scrollWidth: number, clientWidth: number) => {
  const element = document.createElement('span');
  element.textContent = text;
  Object.defineProperty(element, 'scrollWidth', { value: scrollWidth });
  Object.defineProperty(element, 'clientWidth', { value: clientWidth });
  return element;
};

describe('revealOverflowTitle', () => {
  it('名前か補足が切れていれば、両方の文字を空白でつないで title に出す', () => {
    const option = document.createElement('div');
    option.append(part('六角ボルト M12×30 ', 180, 120), part('SUS304 ユニクロ', 80, 80));
    revealOverflowTitle(option);
    expect(option.title).toBe('六角ボルト M12×30 SUS304 ユニクロ');
  });

  it('切れていなければ title を外す(前に付けた title も)', () => {
    const option = document.createElement('div');
    option.title = '前の文字';
    option.append(part('ナット', 40, 120));
    revealOverflowTitle(option);
    expect(option.hasAttribute('title')).toBe(false);
  });

  it('部品の無い候補は候補そのものを測る', () => {
    const option = document.createElement('div');
    option.textContent = '東京商事株式会社';
    Object.defineProperty(option, 'scrollWidth', { value: 200 });
    Object.defineProperty(option, 'clientWidth', { value: 100 });
    revealOverflowTitle(option);
    expect(option.title).toBe('東京商事株式会社');
  });
});