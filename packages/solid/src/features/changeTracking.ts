// 追加(1.8.0): 変更の追跡(trackChanges / onChangesChange / ハンドルの getChanges・markChangesSaved・revertChanges)の機能です
//   (React 版と同じ)。グリッドの上で変えたセルの保存済みの値を控えるコントローラ(core controllers/changeTracker)と、未保存の
//   セルの説明・下部バーの件数・右クリックメニューの「変更を取り消す」の項目(core logic/changeTracking)、文言の既定を渡します。
//   機能セットに無い構成では trackChanges は効かず(開発時に警告)、印も件数も出ません。
import { createChangeTracker } from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/changeTracker';
import {
  buildRevertMenuItems,
  describeUnsavedCell,
  formatUnsavedSummary,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/changeTracking';
import { DEFAULT_CHANGE_TRACKING_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import type { GridFeature, GridFeatureParts } from './types';

export const changeTrackingFeature = {
  createChangeTracker,
  describeUnsavedCell,
  formatUnsavedSummary,
  buildRevertMenuItems,
  localeText: DEFAULT_CHANGE_TRACKING_LOCALE_TEXT,
} satisfies GridFeatureParts<'changeTracking'> as unknown as GridFeature<'changeTracking'>;