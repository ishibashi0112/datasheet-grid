// 点検用の記録(Playwright が window.__e6 から読む)
type Entry = { t: number; name: string; data: unknown }

declare global {
  interface Window {
    __e6: { log: Entry[]; grids: Record<string, unknown>; app: Record<string, unknown> }
  }
}

if (typeof window !== 'undefined' && !window.__e6) {
  window.__e6 = { log: [], grids: {}, app: {} }
}

const safe = (value: unknown): unknown => {
  try {
    return JSON.parse(JSON.stringify(value))
  } catch {
    return String(value)
  }
}

export const log = (name: string, data: unknown) => {
  if (typeof window === 'undefined') return
  window.__e6.log.push({ t: Math.round(performance.now()), name, data: safe(data) })
}

export const exposeGrid = (name: string, handle: unknown) => {
  if (typeof window === 'undefined') return
  window.__e6.grids[name] = handle
}
