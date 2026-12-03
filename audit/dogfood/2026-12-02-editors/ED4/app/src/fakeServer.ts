// ブラウザの中の擬似サーバー。遅延と失敗を入れる。
import type { SettingKind, SettingValue } from './data'

export type SavePayload = { id: string; kind: SettingKind; value: SettingValue; columnKeys: string[] }

declare global {
  interface Window {
    __sent: SavePayload[][]
    __failNext?: boolean
  }
}
window.__sent = []

let calls = 0
const params = new URLSearchParams(location.search)
const failEvery = Number(params.get('failEvery') ?? '4')
const delay = Number(params.get('delay') ?? '500')

export async function saveSettings(payload: SavePayload[]): Promise<{ ok: true; savedAt: string }> {
  // 送る中身を JSON にして記録(参照の共有を避ける)
  window.__sent.push(JSON.parse(JSON.stringify(payload)))
  calls++
  await new Promise((r) => setTimeout(r, delay))
  const fail = window.__failNext ?? (failEvery > 0 && calls % failEvery === 0)
  window.__failNext = undefined
  if (fail) throw new Error('サーバーが混み合っています(503)')
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return { ok: true, savedAt: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}` }
}