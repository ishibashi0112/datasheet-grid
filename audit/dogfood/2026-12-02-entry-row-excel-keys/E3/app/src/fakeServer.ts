// ブラウザ内の擬似サーバー。挿入・更新・削除をまとめて受け取り、遅延のあとで結果を返す。
// 品番は大文字に、品名と備考は前後の空白を詰めて返す(サーバーが値を直す例)。
import type { Item } from './data'

export type SavePayload = {
  insert: Item[]
  update: { id: string; columnKeys: string[]; row: Item }[]
  delete: string[]
}

export type SaveResult = { saved: Item[] }

const normalize = (row: Item): Item => ({
  ...row,
  code: row.code.trim().toUpperCase(),
  name: row.name.trim(),
  note: row.note.trim(),
})

export class FakeServer {
  private table = new Map<string, Item>()
  delayMs = 700
  failNext = false
  /** 0 なら失敗しない。5 なら 5 回に 1 回失敗する。 */
  failEvery = 0
  private calls = 0
  readonly log: { at: number; ok: boolean; insert: number; update: number; delete: number; ms: number }[] = []

  constructor(initial: Item[]) {
    for (const row of initial) this.table.set(row.id, row)
  }

  get size() {
    return this.table.size
  }

  get(id: string) {
    return this.table.get(id)
  }

  async save(payload: SavePayload): Promise<SaveResult> {
    const started = performance.now()
    this.calls += 1
    await new Promise((resolve) => setTimeout(resolve, this.delayMs))
    const fail = this.failNext || (this.failEvery > 0 && this.calls % this.failEvery === 0)
    this.failNext = false
    if (fail) {
      this.log.push({ at: Date.now(), ok: false, insert: payload.insert.length, update: payload.update.length, delete: payload.delete.length, ms: performance.now() - started })
      throw new Error('サーバーが混み合っています(擬似エラー)')
    }
    const saved: Item[] = []
    for (const row of payload.insert) {
      if (this.table.has(row.id)) throw new Error(`二重の挿入: ${row.id}`)
      const next = normalize(row)
      this.table.set(row.id, next)
      saved.push(next)
    }
    for (const { id, row } of payload.update) {
      if (!this.table.has(id)) throw new Error(`無い行の更新: ${id}`)
      const next = normalize(row)
      this.table.set(id, next)
      saved.push(next)
    }
    for (const id of payload.delete) {
      if (!this.table.delete(id)) throw new Error(`無い行の削除: ${id}`)
    }
    this.log.push({ at: Date.now(), ok: true, insert: payload.insert.length, update: payload.update.length, delete: payload.delete.length, ms: performance.now() - started })
    return { saved }
  }

  /** 全件を取り直す(並びはサーバーの挿入順)。 */
  async fetchAll(): Promise<Item[]> {
    await new Promise((resolve) => setTimeout(resolve, this.delayMs))
    return [...this.table.values()]
  }
}
