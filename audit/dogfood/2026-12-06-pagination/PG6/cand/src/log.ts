// 点検用: 通知とハンドルを window へ出す(Playwright から読む)
type Entry = { t: number; grid: string; name: string; data: unknown };
const w = window as unknown as { __log: Entry[]; __h: Record<string, unknown> };
w.__log = w.__log ?? [];
w.__h = w.__h ?? {};

function safe(v: unknown): unknown {
  try {
    return JSON.parse(JSON.stringify(v, (_k, x) => (x instanceof Date ? x.toISOString() : x)));
  } catch {
    return String(v);
  }
}

export function log(grid: string, name: string, data?: unknown) {
  w.__log.push({ t: Math.round(performance.now()), grid, name, data: safe(data) });
}

export function exposeHandle(grid: string, h: unknown) {
  w.__h[grid] = h;
}
