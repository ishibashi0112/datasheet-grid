// コールバックの記録(Playwright から window.__log を読む)。
type Entry = { seq: number; type: string; payload: unknown }
const entries: Entry[] = []
let seq = 0
;(window as unknown as { __log: Entry[] }).__log = entries

function safe(value: unknown): unknown {
  try {
    return JSON.parse(JSON.stringify(value, (_k, v) => (v instanceof Set ? [...v] : v)))
  } catch {
    return String(value)
  }
}

export function log(type: string, payload: unknown) {
  seq += 1
  entries.push({ seq, type, payload: safe(payload) })
  if (new URLSearchParams(location.search).get('verbose') === '1') console.info('[app]', type, payload)
}
