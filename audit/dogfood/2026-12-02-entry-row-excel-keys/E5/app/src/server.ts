// ブラウザの中の擬似サーバー。保存を受けて、正規化した全行を返す(遅延と失敗あり)。
import type { Line } from './data'

export type SavePayload = {
  insert: Line[]
  update: { id: string; columnKeys: string[]; row: Line }[]
  delete: string[]
}

export type FailMode = 'random' | 'never' | 'always'

export type SaveLog = {
  at: number
  ok: boolean
  insert: number
  update: number
  delete: number
  insertIds: string[]
  updateIds: string[]
  deleteIds: string[]
  error?: string
}

// 前後の空白を詰め、品番は大文字にする(サーバーが値を直して返す例)
function normalize(line: Line): Line {
  return { ...line, code: line.code.trim().toUpperCase(), name: line.name.trim() }
}

export function createFakeServer(initial: Line[]) {
  const store = new Map<string, Line>(initial.map((line) => [line.id, line]))
  let failMode: FailMode = 'random'
  let delayMs = 800
  let count = 0
  const log: SaveLog[] = []

  return {
    log,
    setFailMode(mode: FailMode) {
      failMode = mode
    },
    setDelay(ms: number) {
      delayMs = ms
    },
    snapshot(): Line[] {
      return [...store.values()]
    },
    async save(payload: SavePayload): Promise<Line[]> {
      count++
      // ネットワーク越しに送ったものとして写す(グリッドの行の参照を持たない)
      const sent: SavePayload = JSON.parse(JSON.stringify(payload))
      const entry: SaveLog = {
        at: Date.now(),
        ok: false,
        insert: sent.insert.length,
        update: sent.update.length,
        delete: sent.delete.length,
        insertIds: sent.insert.map((line) => line.id),
        updateIds: sent.update.map((u) => u.id),
        deleteIds: sent.delete,
      }
      await new Promise((resolve) => setTimeout(resolve, delayMs))
      const fail = failMode === 'always' || (failMode === 'random' && count % 5 === 0)
      if (fail) {
        entry.error = 'サーバーエラー(503)'
        log.push(entry)
        throw new Error('保存に失敗しました(503)')
      }
      for (const line of sent.insert) {
        if (store.has(line.id)) throw new Error(`二重の挿入: ${line.id}`)
        store.set(line.id, normalize(line))
      }
      for (const u of sent.update) {
        const current = store.get(u.id)
        if (!current) throw new Error(`無い行の更新: ${u.id}`)
        const next: Line = { ...current }
        for (const key of u.columnKeys) (next as Record<string, unknown>)[key] = (u.row as Record<string, unknown>)[key]
        store.set(u.id, normalize(next))
      }
      for (const id of sent.delete) {
        if (!store.delete(id)) throw new Error(`無い行の削除: ${id}`)
      }
      entry.ok = true
      log.push(entry)
      return [...store.values()].map((line) => ({ ...line }))
    },
  }
}

export type FakeServer = ReturnType<typeof createFakeServer>
