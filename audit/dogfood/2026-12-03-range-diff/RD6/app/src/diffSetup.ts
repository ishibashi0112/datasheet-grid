// 1.13.0 の差分の表示と範囲の飾りを URL で切り替える(各画面で共通)
const q = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
export const DIFF = q.get('diff') === '1';
export const DECO = q.get('deco') === '1';

export const ONLY = q.get('only') === '1';
