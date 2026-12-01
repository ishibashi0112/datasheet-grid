// ブラウザ内の擬似サーバー。遅延と失敗を入れる。
import type { Staff } from './data'

export type SavePayload = { id: number; changes: Partial<Staff> }[]

export type FailMode = 'none' | 'random' | 'always'

const saved = new Map<number, Staff>()
export const serverLog: { at: number; payload: SavePayload; ok: boolean }[] = []
let failMode: FailMode = 'random'
let delay: [number, number] = [600, 1200]

export const fakeServer = {
  seed(rows: readonly Staff[]) {
    saved.clear()
    for (const row of rows) saved.set(row.id, { ...row })
  },
  setFailMode(mode: FailMode) {
    failMode = mode
  },
  getFailMode: () => failMode,
  setDelay(min: number, max: number) {
    delay = [min, max]
  },
  get(id: number) {
    return saved.get(id)
  },
  async save(payload: SavePayload): Promise<void> {
    const wait = delay[0] + Math.random() * (delay[1] - delay[0])
    await new Promise((resolve) => setTimeout(resolve, wait))
    const fail = failMode === 'always' || (failMode === 'random' && Math.random() < 0.2)
    serverLog.push({ at: Date.now(), payload: structuredClone(payload), ok: !fail })
    if (fail) throw new Error('サーバーが混み合っています(擬似)')
    for (const { id, changes } of payload) {
      const prev = saved.get(id)
      if (prev) saved.set(id, { ...prev, ...changes } as Staff)
    }
  },
}
