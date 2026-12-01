// 追加(1.7.0 / 検索できる選択エディタ): select エディタの `search` / `loadOptions` / `allowFreeText`(打って絞り込む選択)の
//   機能です。セルが入力欄になり下に候補の一覧を出すエディタの部品と、読み込み中 / 失敗 / 一致なしの文言の既定を渡します。
//   機能セットに無い構成では、これらを指定した列も今までの選択エディタ(一覧から選ぶだけ)で開きます(開発時に警告)。
//   fillRow(選んだ候補でほかの項目も書く)は本体の確定が扱うので、この機能が無くても今までの選択エディタで効きます。
import { DEFAULT_SELECT_SEARCH_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import { SearchSelectCellEditor } from '../editors/SearchSelectCellEditor';
import type { GridFeature, GridFeatureParts } from './types';

export const selectSearchFeature = {
  SearchSelectCellEditor,
  localeText: DEFAULT_SELECT_SEARCH_LOCALE_TEXT,
} satisfies GridFeatureParts<'selectSearch'> as unknown as GridFeature<'selectSearch'>;