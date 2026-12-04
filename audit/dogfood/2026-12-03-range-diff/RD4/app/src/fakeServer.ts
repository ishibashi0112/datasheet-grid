// ブラウザの中の擬似サーバー。600ms 待ち、5 回に 1 回失敗する。
import type { Clause } from './data'

export type SavePayload = {
  insert: Clause[]
  update: Clause[]
  delete: string[]
}

export type ServerLog = { at: number; payload: SavePayload; ok: boolean }

declare global {
  interface Window {
    __rd4?: {
      serverLog: ServerLog[]
      rowsChangeLog: { at: number; source: string; count: number }[]
      failNext?: boolean
      neverFail?: boolean
      [key: string]: unknown
    }
  }
}

export function getDebug() {
  if (!window.__rd4) window.__rd4 = { serverLog: [], rowsChangeLog: [] }
  return window.__rd4
}

let saveCount = 0
let stored: Clause[] | null = null

export async function saveClauses(payload: SavePayload): Promise<void> {
  saveCount += 1
  const debug = getDebug()
  // 中身を写して控える(後から rows が変わっても送った中身が分かるように)
  const snapshot: SavePayload = JSON.parse(JSON.stringify(payload))
  await new Promise((resolve) => setTimeout(resolve, 600))
  const fail = debug.failNext === true || (!debug.neverFail && saveCount % 5 === 0)
  debug.failNext = false
  debug.serverLog.push({ at: Date.now(), payload: snapshot, ok: !fail })
  if (fail) throw new Error('サーバーが混み合っています(擬似の失敗)')
  stored = stored ?? []
}
