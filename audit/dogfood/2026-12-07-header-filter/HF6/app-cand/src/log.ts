// 通知の記録(Playwright から window.__log で読む)
export type LogEntry = { type: string; value: unknown }
declare global {
  interface Window {
    __log: LogEntry[]
    __grid: unknown
    __askRequests: unknown[]
  }
}
window.__log = window.__log ?? []
window.__askRequests = window.__askRequests ?? []
export const log = (type: string, value: unknown) => {
  window.__log.push({ type, value: JSON.parse(JSON.stringify(value ?? null)) })
}
