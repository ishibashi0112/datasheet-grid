// ブラウザ内の擬似サーバー(遅延と失敗あり)
import type { Attendance } from './data'

export type SavePayload = {
  insert: Attendance[]
  update: { id: string; columnKeys: string[]; row: Attendance }[]
  delete: string[]
}

export type SaveLogEntry = { at: number; ok: boolean; payload: SavePayload }

// 時刻を 'HH:mm' にそろえる(サーバー側の正規化。'9:5' → '09:05')
function normalizeTime(v: string): string {
  const m = /^(\d{1,2}):(\d{1,2})$/.exec(v.trim())
  if (!m) return v.trim()
  return `${m[1].padStart(2, '0')}:${m[2].padStart(2, '0')}`
}

function normalize(row: Attendance): Attendance {
  return { ...row, clockIn: normalizeTime(row.clockIn ?? ''), clockOut: normalizeTime(row.clockOut ?? ''), note: (row.note ?? '').trimEnd() }
}

export function createFakeServer(initial: Attendance[]) {
  let table = initial.map((r) => ({ ...r }))
  let calls = 0
  const log: SaveLogEntry[] = []
  const settings = { delayMs: 800, failEvery: 5, forceFail: false }

  async function save(payload: SavePayload): Promise<{ rows: Attendance[] }> {
    calls++
    const snapshot = JSON.parse(JSON.stringify(payload)) as SavePayload
    await new Promise((r) => setTimeout(r, settings.delayMs))
    const fail = settings.forceFail || (settings.failEvery > 0 && calls % settings.failEvery === 0)
    log.push({ at: Date.now(), ok: !fail, payload: snapshot })
    if (fail) throw new Error('サーバーで保存できませんでした(503)')
    const del = new Set(snapshot.delete)
    table = table.filter((r) => !del.has(r.id))
    const byId = new Map(table.map((r, i) => [r.id, i]))
    for (const u of snapshot.update) {
      const i = byId.get(u.id)
      if (i === undefined) continue
      const next = { ...table[i] }
      for (const k of u.columnKeys) (next as Record<string, unknown>)[k] = (u.row as Record<string, unknown>)[k]
      table[i] = normalize(next)
    }
    for (const ins of snapshot.insert) {
      if (byId.has(ins.id)) continue
      table.push(normalize(ins))
    }
    return { rows: table.map((r) => ({ ...r })) }
  }

  return {
    save,
    settings,
    log,
    snapshot: () => table.map((r) => ({ ...r })),
  }
}
