// ブラウザ内の擬似サーバー。遅延(500〜1,500ms)と失敗(既定 20%)を入れる。
import type { Inspection } from './data'

export type SavePayload = { id: string; columnKeys: string[]; values: Partial<Inspection> }[]

export const serverState = {
  failRate: 0.2,
  minDelay: 500,
  maxDelay: 1500,
  saved: new Map<string, Partial<Inspection>>(),
  log: [] as { at: number; ok: boolean; payload: SavePayload }[],
}

declare global {
  interface Window {
    __server: typeof serverState
  }
}
window.__server = serverState

export async function saveInspections(payload: SavePayload): Promise<void> {
  const delay = serverState.minDelay + Math.random() * (serverState.maxDelay - serverState.minDelay)
  await new Promise((resolve) => setTimeout(resolve, delay))
  if (Math.random() < serverState.failRate) {
    serverState.log.push({ at: Date.now(), ok: false, payload })
    throw new Error('サーバーで保存に失敗しました(503)')
  }
  for (const item of payload) {
    serverState.saved.set(item.id, { ...serverState.saved.get(item.id), ...item.values })
  }
  serverState.log.push({ at: Date.now(), ok: true, payload })
}
