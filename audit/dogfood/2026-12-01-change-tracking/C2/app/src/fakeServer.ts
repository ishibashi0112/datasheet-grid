// ブラウザの中の擬似サーバー。ほかの人の更新を 2 秒ごとに「WebSocket」で配り、保存は差分だけを受け取って競合を返す。
import { COUNTERS, WAREHOUSES, makeItem, mulberry32, type StockRow } from './data';

export type EditableKey = 'location' | 'countQty' | 'counter' | 'checked' | 'note';
export const EDITABLE_KEYS: EditableKey[] = ['location', 'countQty', 'counter', 'checked', 'note'];

export type RowPatch = { id: string; changes: Partial<StockRow> };
export type SocketMessage =
  | { type: 'patch'; patches: RowPatch[]; by: string }
  | { type: 'insert'; rows: StockRow[]; by: string }
  | { type: 'delete'; ids: string[]; by: string };

export type SaveItem = {
  id: string;
  values: Partial<Record<string, unknown>>; // 送る値(直した列だけ)
  base: Partial<Record<string, unknown>>; // 直す前の値(original)
  force?: boolean; // true なら競合を見ずに書く(自分の値で送り直す)
};
export type Conflict = { id: string; column: string; base: unknown; mine: unknown; theirs: unknown };
export type SaveResult = {
  saved: { id: string; columns: string[] }[]; // 書けた列
  conflicts: Conflict[];
  missing: string[]; // サーバーに無い行(ほかの人が消した)
  normalized: RowPatch[]; // サーバーが直した値(前後の空白を詰める)
};

const OTHER_USERS = ['倉庫管理システム', '出荷係 木村', '入荷係 林', '棚卸し班 斎藤'];

export class FakeServer {
  rows = new Map<string, StockRow>();
  private listeners = new Set<(m: SocketMessage) => void>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private rand = mulberry32(7);
  private nextItemIndex = 900000;
  failRate = 0.1;
  latency: [number, number] = [500, 1500];
  echo = true;
  // 1 回の配信で書き換える行の数
  patchPerTick = 20;
  // ほかの人が実棚数を書く割合(競合が起きる)
  otherCountRate = 0.3;
  log: string[] = [];

  constructor(initial: StockRow[]) {
    for (const r of initial) this.rows.set(r.id, { ...r });
  }

  subscribe(fn: (m: SocketMessage) => void) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit(m: SocketMessage) {
    for (const fn of this.listeners) fn(m);
  }

  start(ms = 2000) {
    this.stop();
    this.timer = setInterval(() => this.tick(), ms);
  }
  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
  get running() {
    return this.timer !== null;
  }

  private randomIds(n: number) {
    const ids = [...this.rows.keys()];
    const out: string[] = [];
    for (let i = 0; i < n; i++) out.push(ids[Math.floor(this.rand() * ids.length)]!);
    return out;
  }

  // ほかの人の更新を 1 回配る。
  tick() {
    const patches: RowPatch[] = [];
    for (const id of this.randomIds(this.patchPerTick)) {
      const row = this.rows.get(id)!;
      const changes: Partial<StockRow> = {
        bookQty: Math.max(0, row.bookQty + Math.floor(this.rand() * 21) - 10),
        updatedBy: OTHER_USERS[Math.floor(this.rand() * OTHER_USERS.length)]!,
      };
      if (this.rand() < this.otherCountRate) {
        changes.countQty = Math.floor(this.rand() * 500);
        changes.counter = COUNTERS[Math.floor(this.rand() * COUNTERS.length)]!;
        changes.updatedBy = '棚卸し班 斎藤';
      }
      Object.assign(row, changes);
      patches.push({ id, changes });
    }
    this.emit({ type: 'patch', patches, by: 'ほかの人' });
  }

  // 試験用: 決まった行の決まった列をほかの人が書く。
  otherEdit(id: string, changes: Partial<StockRow>, by = '棚卸し班 斎藤') {
    const row = this.rows.get(id);
    if (!row) return;
    Object.assign(row, changes, { updatedBy: by });
    this.emit({ type: 'patch', patches: [{ id, changes: { ...changes, updatedBy: by } }], by });
  }

  // ほかの人が行を足す(新しい品目の入荷)。
  insertRow(warehouseIndex = 0): StockRow {
    const wh = WAREHOUSES[warehouseIndex % WAREHOUSES.length]!;
    const item = makeItem(this.rand, this.nextItemIndex++);
    const row: StockRow = {
      id: `${wh.code}-${item.sku}`,
      warehouse: wh.name,
      sku: item.sku,
      name: `${item.name}(新規)`,
      category: item.category,
      location: 'Z-99-1',
      bookQty: 10,
      countQty: null,
      counter: '',
      checked: false,
      note: '',
      updatedBy: '入荷係 林',
    };
    this.rows.set(row.id, { ...row });
    this.emit({ type: 'insert', rows: [row], by: '入荷係 林' });
    return row;
  }

  // ほかの人が行を消す(品目の廃止)。
  deleteRows(ids: string[]) {
    for (const id of ids) this.rows.delete(id);
    this.emit({ type: 'delete', ids, by: '倉庫管理システム' });
  }

  // 消した行を同じキーで戻す(試験用)
  restoreRow(row: StockRow) {
    this.rows.set(row.id, { ...row });
    this.emit({ type: 'insert', rows: [{ ...row }], by: '倉庫管理システム' });
  }

  private wait(ms: number) {
    return new Promise((r) => setTimeout(r, ms));
  }

  // 保存(差分だけ)。列ごとに base と今のサーバーの値を比べる。
  async save(items: SaveItem[]): Promise<SaveResult> {
    const [lo, hi] = this.latency;
    const total = lo + this.rand() * (hi - lo);
    await this.wait(total / 2);
    if (this.rand() < this.failRate) {
      await this.wait(total / 2);
      throw new Error('サーバーに接続できませんでした(503)');
    }
    const result: SaveResult = { saved: [], conflicts: [], missing: [], normalized: [] };
    const echo: RowPatch[] = [];
    for (const item of items) {
      const row = this.rows.get(item.id);
      if (!row) {
        result.missing.push(item.id);
        continue;
      }
      const columns: string[] = [];
      const changes: Partial<StockRow> = {};
      const normalized: Partial<StockRow> = {};
      for (const [col, mine] of Object.entries(item.values)) {
        const theirs = (row as Record<string, unknown>)[col];
        const base = item.base[col];
        if (!item.force && !Object.is(theirs, base) && !Object.is(theirs, mine)) {
          result.conflicts.push({ id: item.id, column: col, base, mine, theirs });
          continue;
        }
        let value = mine;
        if (col === 'note' && typeof mine === 'string') {
          const trimmed = mine.replace(/^[\s　]+|[\s　]+$/g, '');
          if (trimmed !== mine) {
            value = trimmed;
            (normalized as Record<string, unknown>)[col] = trimmed;
          }
        }
        (changes as Record<string, unknown>)[col] = value;
        columns.push(col);
      }
      if (columns.length > 0) {
        Object.assign(row, changes, { updatedBy: 'あなた' });
        result.saved.push({ id: item.id, columns });
        echo.push({ id: item.id, changes: { ...changes, updatedBy: 'あなた' } });
      }
      if (Object.keys(normalized).length > 0) result.normalized.push({ id: item.id, changes: normalized });
    }
    // 保存した値はほかの人と同じく WebSocket でも配る(応答より先に届く)
    if (this.echo && echo.length > 0) this.emit({ type: 'patch', patches: echo, by: 'あなた(エコー)' });
    await this.wait(total / 2);
    return result;
  }
}
