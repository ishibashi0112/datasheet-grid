// 新しいエディタへ移した後のデータの形(タグは文字 → 配列、完了日時を足す)
import { createAssets, createOrders, createRandom, createSteps, TAGS, type Asset, type Step, type WorkOrder } from './data'

export type WorkOrderV2 = Omit<WorkOrder, 'tags'> & { tags: string[]; completedAt: string | null }
export type AssetV2 = Omit<Asset, 'tags'> & { tags: string[] }
export type StepV2 = Omit<Step, 'tags'> & { tags: string[] }

// タグの値はコード、名前は日本語
export const TAG_CODES: Record<string, string> = {
  緊急: 'urgent',
  屋外: 'outdoor',
  高所: 'height',
  夜間: 'night',
  要立会い: 'witness',
  部品待ち: 'parts',
}
export const TAG_OPTIONS = TAGS.map((label) => ({ value: TAG_CODES[label], label }))

const pad = (n: number) => String(n).padStart(2, '0')

// 1.10 の「,」でつないだ文字を配列へ
export const splitTags = (text: string) =>
  text
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => TAG_CODES[t] ?? t)

export function migrateOrders(rows: WorkOrder[], seed = 31): WorkOrderV2[] {
  const random = createRandom(seed)
  return rows.map((row) => ({
    ...row,
    tags: splitTags(row.tags),
    completedAt:
      row.workDate && random() < 0.7 ? `${row.workDate}T${pad(9 + Math.floor(random() * 9))}:${pad(Math.floor(random() * 4) * 15)}` : null,
  }))
}

export const createOrdersV2 = (count: number, seed?: number) => migrateOrders(createOrders(count, seed))
export const createAssetsV2 = (): AssetV2[] => createAssets().map((a) => ({ ...a, tags: a.tags ? a.tags.split(',') : [] }))
export const createStepsV2 = (): StepV2[] => createSteps().map((s) => ({ ...s, tags: s.tags ? s.tags.split(',') : [] }))
