// ブラウザの中の擬似サーバー。遅延 600ms、5 回に 1 回失敗する。
import type { Shift } from './data'

export type PublishBody = {
  insert: Shift[]
  update: Shift[]
  delete: (string | number)[]
}

export const serverLog: { at: number; body: PublishBody; ok: boolean }[] = []
let calls = 0

export async function publishShifts(body: PublishBody): Promise<void> {
  calls++
  const fail = (window as any).__forceFail ?? calls % 5 === 0
  // 送った中身はその時点の写しで残す
  const copy: PublishBody = JSON.parse(JSON.stringify(body))
  await new Promise((resolve) => setTimeout(resolve, 600))
  serverLog.push({ at: Date.now(), body: copy, ok: !fail })
  if (fail) throw new Error('サーバーが混み合っています(擬似)')
}
