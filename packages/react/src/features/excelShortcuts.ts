// 追加(1.10.0): Excel のキー(excelShortcuts)のうち、切り取り以外の 6 つ(Ctrl / ⌘ + D の下へコピー・Ctrl / ⌘ + R の右へ
//   コピー・Ctrl / ⌘ + Enter の一括入力・Ctrl / ⌘ + ; の今日の日付・Shift + Space の行を選ぶ・Ctrl + Space の列を選ぶ)の機能です
//   (core engine/excelShortcutCommands)。機能セットに無い構成では 6 つは効かず(excelShortcuts で書いたら開発時に警告)、
//   切り取りは本体なので効きます。
import { createExcelShortcutCommands } from '@ishibashi0112/spreadsheet-grid-core/internal/engine/excelShortcutCommands';
import type { GridFeature, GridFeatureParts } from './types';

export const excelShortcutsFeature = {
  createExcelShortcutCommands,
} satisfies GridFeatureParts<'excelShortcuts'> as unknown as GridFeature<'excelShortcuts'>;