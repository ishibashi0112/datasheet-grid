// 通知の控え(点検のスクリプトが window.__log を読む)
type Entry = { seq: number; name: string; data: unknown };

declare global {
  interface Window {
    __log: Entry[];
    __grid: unknown;
    __extra: Record<string, unknown>;
  }
}

if (typeof window !== 'undefined') {
  window.__log ??= [];
  window.__extra ??= {};
}

let seq = 0;

function safe(value: unknown, depth = 0): unknown {
  if (depth > 6) return '…';
  if (value === null || value === undefined) return value;
  if (typeof value === 'function') return '[fn]';
  if (value instanceof Event) return `[event ${value.type}]`;
  if (typeof Element !== 'undefined' && value instanceof Element) return `[el ${value.tagName}]`;
  if (Array.isArray(value)) {
    if (value.length > 30) return { length: value.length, head: value.slice(0, 5).map((v) => safe(v, depth + 1)) };
    return value.map((v) => safe(v, depth + 1));
  }
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) out[k] = safe(v, depth + 1);
    return out;
  }
  return value;
}

export function log(name: string, data?: unknown) {
  if (typeof window === 'undefined') return;
  window.__log.push({ seq: ++seq, name, data: safe(data) });
}

/** 前と後の行の配列の違い(変わった行のキーと列) */
export function diffRows<T extends { id: string }>(prev: readonly T[], next: readonly T[]) {
  const before = new Map(prev.map((r) => [r.id, r]));
  const changed: { id: string; fields: Record<string, [unknown, unknown]> }[] = [];
  const added: string[] = [];
  for (const row of next) {
    const old = before.get(row.id);
    if (!old) {
      added.push(row.id);
      continue;
    }
    if (old === row) continue;
    const fields: Record<string, [unknown, unknown]> = {};
    for (const key of new Set([...Object.keys(old), ...Object.keys(row)])) {
      const a = (old as Record<string, unknown>)[key];
      const b = (row as Record<string, unknown>)[key];
      if (JSON.stringify(a) !== JSON.stringify(b)) fields[key] = [a, b];
    }
    changed.push({ id: row.id, fields });
  }
  const nextIds = new Set(next.map((r) => r.id));
  const removed = prev.filter((r) => !nextIds.has(r.id)).map((r) => r.id);
  const orderChanged = prev.length === next.length && prev.some((r, i) => r.id !== next[i]!.id);
  return { length: next.length, changed, added, removed, orderChanged };
}
