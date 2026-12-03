// 追加(1.11.0 / 時刻・日時・カレンダーの日付のエディタ): time / datetime / date の `picker: 'calendar'` のエディタの機能です(React 版と
//   同じ)。セルが文字の入力欄になり、下にカレンダー(遅れて読み込む)か時刻の一覧を出すエディタの部品と、読み上げの名前の文言の
//   既定を渡します。機能セットに無い構成では、time / datetime は文字の入力欄、calendar の date はブラウザの日付の入力欄で開きます
//   (開発時に警告)。値の形(セルとコピーの文字・貼り付け・検査)は本体が扱うので、この機能が無くても同じです。
import { DEFAULT_DATE_TIME_EDITORS_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import { DateTimeCellEditor } from '../editors/DateTimeCellEditor';
import type { GridFeature, GridFeatureParts } from './types';

export const dateTimeEditorsFeature = {
  DateTimeCellEditor,
  localeText: DEFAULT_DATE_TIME_EDITORS_LOCALE_TEXT,
} satisfies GridFeatureParts<'dateTimeEditors'> as unknown as GridFeature<'dateTimeEditors'>;
