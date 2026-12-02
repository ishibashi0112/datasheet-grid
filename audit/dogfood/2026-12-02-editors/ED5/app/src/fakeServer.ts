// ブラウザの中の擬似サーバー。600ms 待って、4 回に 1 回(と __failNext のとき)失敗する。
import type { Booking } from './data'

export type SavePayload = {
  insert: Booking[]
  update: { id: string; columnKeys: string[]; row: Booking }[]
  delete: string[]
}

declare global {
  interface Window {
    __serverLog: { at: number; ok: boolean; payload: SavePayload }[]
    __failNext?: boolean
    __failEvery?: number
  }
}

window.__serverLog = []
let calls = 0

export async function saveBookings(payload: SavePayload): Promise<{ saved: number }> {
  // 送った時点の中身を写して控える(送った後にアプリが行を変えても記録が変わらないように)
  const body = JSON.parse(JSON.stringify(payload)) as SavePayload
  calls += 1
  await new Promise((resolve) => setTimeout(resolve, 600))
  const failEvery = window.__failEvery ?? 4
  const fail = window.__failNext === true || (failEvery > 0 && calls % failEvery === 0)
  window.__failNext = false
  window.__serverLog.push({ at: Date.now(), ok: !fail, payload: body })
  if (fail) throw new Error('サーバーが混み合っています(503)')
  return { saved: body.insert.length + body.update.length + body.delete.length }
}
