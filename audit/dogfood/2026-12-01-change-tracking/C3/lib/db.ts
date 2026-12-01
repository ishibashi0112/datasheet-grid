import 'server-only';
import { seedEmployees } from './seed';
import type { Employee } from './types';

// ブラウザの外(Next.js のサーバー)のメモリに置く擬似の DB。
const g = globalThis as unknown as { __employees?: Map<string, Employee>; __order?: string[] };
function store() {
  if (!g.__employees) {
    const rows = seedEmployees(2000);
    g.__employees = new Map(rows.map((r) => [r.id, r]));
    g.__order = rows.map((r) => r.id);
  }
  return { map: g.__employees, order: g.__order! };
}

export function listEmployees(): Employee[] {
  const { map, order } = store();
  return order.map((id) => map.get(id)!).filter(Boolean);
}
export function getEmployee(id: string) {
  return store().map.get(id);
}
export function putEmployee(e: Employee) {
  store().map.set(e.id, e);
}
export function resetDb() {
  g.__employees = undefined;
  g.__order = undefined;
}
