// 追加(1.10.0): Excel のキー(excelShortcuts)のうち、切り取り以外の 6 つ(下へコピー・右へコピー・一括入力・今日の日付・
//   行を選ぶ・列を選ぶ)の機能です(core engine/excelShortcutCommands。React 版と同じ)。機能セットに無い構成では 6 つは効かず
//   (excelShortcuts で書いたら開発時に警告)、切り取りは本体なので効きます。
import { createExcelShortcutCommands } from '@ishibashi0112/spreadsheet-grid-core/internal/engine/excelShortcutCommands';
import type { GridFeature, GridFeatureParts } from './types';

export const excelShortcutsFeature = {
  createExcelShortcutCommands,
} satisfies GridFeatureParts<'excelShortcuts'> as unknown as GridFeature<'excelShortcuts'>;