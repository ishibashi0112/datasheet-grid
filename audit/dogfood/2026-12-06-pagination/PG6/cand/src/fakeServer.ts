// ブラウザの中の擬似サーバー。遅延と失敗を入れる。
// URL のクエリで調整: ?delay=800(読み込み ms)&saveDelay=600&fail=0.2(保存の失敗の割合)&loadFail=0(読み込みの失敗の割合)
import type { ColumnFilterValue, ServerSideQuery } from '@ishibashi0112/spreadsheet-grid';
import { makeOrders, makeProducts, type Order, type Product } from './data';

const params = new URLSearchParams(location.search);
const num = (k: string, d: number) => (params.has(k) ? Number(params.get(k)) : d);
export const config = {
  delay: num('delay', 800),
  saveDelay: num('saveDelay', 600),
  fail: num('fail', 0),
  loadFail: num('loadFail', 0),
  orders: num('orders', 1200),
};

// 失敗の判定はシード付き(再現できるように)
let failSeq = 0;
const shouldFail = (rate: number) => {
  if (rate <= 0) return false;
  failSeq++;
  return failSeq % Math.round(1 / rate) === 0;
};

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => { clearTimeout(t); reject(signal.reason); }, { once: true });
  });

// サーバーへ届いた内容を控える(点検用)
export const serverLog: Array<{ at: number; kind: string; body: unknown }> = [];
(window as unknown as { __serverLog: typeof serverLog }).__serverLog = serverLog;

// ---- 受注 ----
let orderDb: Order[] = makeOrders(config.orders);

export async function fetchOrders(): Promise<Order[]> {
  serverLog.push({ at: Date.now(), kind: 'fetchOrders', body: null });
  await sleep(config.delay);
  if (shouldFail(config.loadFail)) throw new Error('読み込みに失敗しました');
  return orderDb.map((o) => ({ ...o }));
}

export async function saveOrders(changed: Order[], added: Order[], removedIds: string[]): Promise<Order[]> {
  serverLog.push({ at: Date.now(), kind: 'saveOrders', body: { changed, added, removedIds } });
  await sleep(config.saveDelay);
  if (shouldFail(config.fail)) throw new Error('保存に失敗しました(サーバーが混み合っています)');
  const byId = new Map(changed.map((r) => [r.id, r]));
  orderDb = orderDb.filter((o) => !removedIds.includes(o.id)).map((o) => (byId.has(o.id) ? { ...byId.get(o.id)! } : o));
  orderDb.push(...added.map((a) => ({ ...a })));
  return orderDb.map((o) => ({ ...o }));
}

// ---- 商品(SSRM)----
let products: Product[] = makeProducts(20000);

function matchFilter(value: unknown, filter: ColumnFilterValue): boolean {
  switch (filter.kind) {
    case 'text':
      return String(value ?? '').toLowerCase().includes(filter.value.toLowerCase());
    case 'set': {
      const hit = filter.values.includes(String(value ?? ''));
      return filter.mode === 'exclude' ? !hit : hit;
    }
    case 'number': {
      const p = filter.parsed;
      if (p === null) return true;
      if (p.mode === 'blank' || p.mode === 'notBlank') return (value == null) === (p.mode === 'blank');
      const n = Number(value);
      if (p.mode === 'range') return n >= p.min && n <= p.max;
      switch (p.operator) {
        case '>': return n > p.value;
        case '>=': return n >= p.value;
        case '<': return n < p.value;
        case '<=': return n <= p.value;
        case '=': return n === p.value;
        case '!=': return n !== p.value;
      }
      return true;
    }
    default:
      return true;
  }
}
const collator = new Intl.Collator('ja');
function applyQuery(q: ServerSideQuery): Product[] {
  let r = products;
  const g = q.globalText?.toLowerCase();
  if (g) r = r.filter((p) => Object.values(p).some((v) => String(v).toLowerCase().includes(g)));
  for (const [k, f] of Object.entries(q.columnFilters ?? {})) r = r.filter((p) => matchFilter(p[k as keyof Product], f));
  if (q.sort && q.sort.length) {
    r = [...r].sort((a, b) => {
      for (const { columnKey, direction } of q.sort!) {
        const av = a[columnKey as keyof Product];
        const bv = b[columnKey as keyof Product];
        const d = typeof av === 'number' && typeof bv === 'number' ? av - bv : collator.compare(String(av), String(bv));
        if (d) return direction === 'desc' ? -d : d;
      }
      return 0;
    });
  }
  return r;
}

export async function fetchProducts(p: { startIndex: number; endIndex: number; query: ServerSideQuery; signal: AbortSignal }) {
  serverLog.push({ at: Date.now(), kind: 'getRows', body: { startIndex: p.startIndex, endIndex: p.endIndex, query: p.query } });
  await sleep(Math.min(config.delay, 400), p.signal);
  const result = applyQuery(p.query);
  return { rows: result.slice(p.startIndex, p.endIndex), totalRowCount: result.length };
}

export async function updateProducts(updates: Array<{ rowKey: unknown; row: Product }>) {
  serverLog.push({ at: Date.now(), kind: 'updateRows', body: updates.map((u) => ({ rowKey: u.rowKey, row: u.row })) });
  await sleep(config.saveDelay);
  if (shouldFail(config.fail)) throw new Error('保存に失敗しました');
  const byId = new Map(updates.map((u) => [u.row.id, u.row]));
  products = products.map((p) => byId.get(p.id) ?? p);
}
