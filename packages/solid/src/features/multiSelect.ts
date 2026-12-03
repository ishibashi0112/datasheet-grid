// 追加(1.11.0 / 複数選択): `editor: { type: 'select', multiple: true }` の機能です(React 版と同じ)。セルの中にチップを並べ、下に
//   候補の一覧(チェックつき)を出すエディタと、セルのチップの部品、エディタの文言の既定を渡します。機能セットに無い構成では、
//   エディタは文字の入力欄、セルは名前を区切りでつないだ文字です(開発時に警告)。値の扱いは本体にあるので、この機能が無くても同じです。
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