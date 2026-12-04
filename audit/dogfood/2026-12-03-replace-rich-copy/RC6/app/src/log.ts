// 操作の記録(点検のスクリプトが window.__log を読む)
declare global {
  interface Window {
    __log?: { grid: string; event: string; data: unknown; at: number }[]
  }
}

function safe(data: unknown): unknown {
  try {
    return JSON.parse(JSON.stringify(data))
  } catch {
    return String(data)
  }
}

export function track(grid: string, event: string, data: unknown) {
  ;(window.__log ??= []).push({ grid, event, data: safe(data), at: Date.now() })
}
