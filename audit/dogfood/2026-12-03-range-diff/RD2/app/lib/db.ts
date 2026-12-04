// ブラウザの外の擬似の DB(Next のサーバーのプロセスの中。Route Handler とページで共有するため globalThis)
import { generateMonths, type Item } from './inventory';

type Db = { november: Item[]; december: Item[]; saves: number; log: unknown[] };

const g = globalThis as unknown as { __rd2db?: Db };

export function db(): Db {
  if (!g.__rd2db) {
    const { november, december } = generateMonths();
    g.__rd2db = { november, december, saves: 0, log: [] };
  }
  return g.__rd2db;
}

export function resetDb() {
  g.__rd2db = undefined;
  return db();
}
