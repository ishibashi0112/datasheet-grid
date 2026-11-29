// 追加(1.6.0 / 列見出しの多段化): 列のグループ(columnGroups)の機能です(React 版と同じ部品)。定義の木・開閉で隠す列・段の
//   区切り・列を置ける所の判定(core logic/columnGroups)と、段の見出しを各ペインに描く部品、開閉のボタンと掴み手の文言の既定を
//   渡します。機能セットに無い構成では columnGroups を渡しても段は出ません(開発時に警告)。
import {
  buildColumnGroupTree,
  columnHeaderSpanRows,
  computeColumnBlockReorderedKeys,
  createColumnChooserDropClamp,
  followColumnKeysAfterColumnGroupChange,
  placeUnpinnedColumnInGroup,
  resolveColumnMenuGroupToggles,
  resolveColumnGroupDistinctTitles,
  resolveCollapsedColumnKeys,
  resolveColumnDragItem,
  resolveColumnGroupDragItem,
  resolveColumnGroupDropPlacement,
  warnUnknownColumnGroupKeys,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/columnGroups';
import { DEFAULT_COLUMN_GROUPS_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import { GridColumnGroupHeader } from '../view/GridColumnGroupHeader';
import type { GridFeature, GridFeatureParts } from './types';

export const columnGroupsFeature = {
  buildColumnGroupTree,
  warnUnknownColumnGroupKeys,
  resolveCollapsedColumnKeys,
  followColumnKeysAfterColumnGroupChange,
  placeUnpinnedColumnInGroup,
  resolveColumnMenuGroupToggles,
  resolveColumnGroupDistinctTitles,
  columnHeaderSpanRows,
  createColumnChooserDropClamp,
  resolveColumnDragItem,
  resolveColumnGroupDragItem,
  resolveColumnGroupDropPlacement,
  computeColumnBlockReorderedKeys,
  ColumnGroupHeader: GridColumnGroupHeader,
  localeText: DEFAULT_COLUMN_GROUPS_LOCALE_TEXT,
} satisfies GridFeatureParts<'columnGroups'> as unknown as GridFeature<'columnGroups'>;
