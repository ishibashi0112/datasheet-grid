// ブラウザの中の擬似サーバー(遅延と失敗あり。失敗は 5 回に 1 回 = 呼んだ回数で決める)
import { makeItems, type Item } from './data';
import type { ServerSideDataSource } from '@ishibashi0112/spreadsheet-grid';

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(t);
      reject(new DOMException('aborted', 'AbortError'));
    });
  });

let db: Item[] = makeItems(2000);
let saveCalls = 0;
export const sentToServer: unknown[] = [];

export async function fetchItems(): Promise<Item[]> {
  await wait(500);
  return db.map((r) => ({ ...r, tags: [...r.tags] }));
}

export async function saveItems(rows: { rowKey: unknown; row: Item; columnKeys: string[] }[]): Promise<void> {
  saveCalls++;
  sentToServer.push({ kind: 'save', call: saveCalls, rows: rows.map((r) => ({ rowKey: r.rowKey, columnKeys: r.columnKeys, row: r.row })) });
  await wait(600);
  if (saveCalls % 5 === 0) throw new Error('サーバーが混み合っています(擬似)');
  const byId = new Map(rows.map((r) => [r.row.id, r.row]));
  db = db.map((r) => byId.get(r.id) ?? r);
}

// serverSide の表(5,000 行)
const ssrmDb: Item[] = makeItems(5000, 1234);
let ssrmWrites = 0;

export const ssrmDataSource: ServerSideDataSource<Item> = {
  blockSize: 100,
  initialRowCount: 5000,
  getRows: async ({ startIndex, endIndex, query, signal }) => {
    await wait(300, signal);
    let rows = ssrmDb;
    const q = query.globalText?.trim();
    if (q) rows = rows.filter((r) => r.name.includes(q) || r.code.includes(q));
    const sort = query.sort ?? [];
    if (sort.length > 0) {
      const s = sort[0]!;
      rows = [...rows].sort((a, b) => {
        const av = (a as Record<string, unknown>)[s.columnKey];
        const bv = (b as Record<string, unknown>)[s.columnKey];
        const c = av == null ? 1 : bv == null ? -1 : av < bv ? -1 : av > bv ? 1 : 0;
        return s.direction === 'asc' ? c : -c;
      });
    }
    return { rows: rows.slice(startIndex, endIndex).map((r) => ({ ...r })), totalRowCount: rows.length };
  },
  updateRows: async ({ updates }) => {
    ssrmWrites++;
    sentToServer.push({ kind: 'ssrm-update', call: ssrmWrites, updates: updates.map((u) => ({ rowKey: u.rowKey, changes: u.changes })) });
    await wait(600);
    if (ssrmWrites % 5 === 0) throw new Error('保存に失敗しました(擬似)');
    for (const u of updates) {
      const i = ssrmDb.findIndex((r) => r.id === u.rowKey);
      if (i >= 0) ssrmDb[i] = { ...u.row };
    }
  },
};
