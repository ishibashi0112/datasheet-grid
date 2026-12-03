// 追加(1.11.0 / 複数選択): `editor: { type: 'select', multiple: true }` の機能です。セルの中にチップを並べ、下に候補の一覧
//   (チェックつき)を出すエディタと、セルのチップの部品、エディタの文言の既定を渡します。機能セットに無い構成では、エディタは
//   文字の入力欄(確定した文字を区切りで分けて候補に当てる)、セルは名前を区切りでつないだ文字です(開発時に警告)。値の扱い
//   (貼り付け・コピー・CSV・検索・フィルター・変更の追跡の比べ方)は本体にあるので、この機能が無くても同じです。
import { DEFAULT_MULTI_SELECT_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import {
  resolveMultiSelectChipLabels,
  splitRangesByChips,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/multiSelect';
import { MultiSelectCellEditor } from '../editors/MultiSelectCellEditor';
import { GridMultiSelectChips } from '../view/GridMultiSelectChips';
import type { GridFeature, GridFeatureParts } from './types';

export const multiSelectFeature = {
  MultiSelectCellEditor,
  MultiSelectChips: GridMultiSelectChips,
  resolveChipLabels: resolveMultiSelectChipLabels,
  splitRangesByChips,
  localeText: DEFAULT_MULTI_SELECT_LOCALE_TEXT,
} satisfies GridFeatureParts<'multiSelect'> as unknown as GridFeature<'multiSelect'>;