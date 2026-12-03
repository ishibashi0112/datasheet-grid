// 追加(1.11.0 / 時刻・日時・カレンダーの日付のエディタ): `editor: { type: 'time' }` / `{ type: 'datetime' }` /
//   `{ type: 'date', picker: 'calendar' }` のエディタの機能です。セルが文字の入力欄になり、下にカレンダー(遅れて読み込む)か
//   時刻の一覧(`picker: 'list'`)を出すエディタの部品と、カレンダー・時刻の一覧・時刻の入力欄の名前の文言の既定を渡します。
//   機能セットに無い構成では、time / datetime は文字の入力欄、`picker: 'calendar'` の date はブラウザの日付の入力欄で開きます
//   (開発時に警告)。値の読み方(貼り付け・既定のパーサ・strict の検査)とセルの文字は本体にあるので、この機能が無くても同じです。
import { DEFAULT_DATE_TIME_EDITORS_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import { DateTimeCellEditor } from '../editors/DateTimeCellEditor';
import type { GridFeature, GridFeatureParts } from './types';

export const dateTimeEditorsFeature = {
  DateTimeCellEditor,
  localeText: DEFAULT_DATE_TIME_EDITORS_LOCALE_TEXT,
} satisfies GridFeatureParts<'dateTimeEditors'> as unknown as GridFeature<'dateTimeEditors'>;
