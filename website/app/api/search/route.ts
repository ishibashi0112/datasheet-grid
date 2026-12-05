import { source } from '@/lib/source';
import { createFromSource } from 'fumadocs-core/search/server';

// 変更(英語版): 言語ごとに索引を作り、検索のダイアログは開いているページの言語で探す。
//   日本語も 'english' のまま(Orama の日本語は別の分かち書きの部品が要る。今までと同じ探し方)。
export const { GET } = createFromSource(source, {
  // https://docs.orama.com/docs/orama-js/supported-languages
  localeMap: {
    ja: 'english',
    en: 'english',
  },
});
