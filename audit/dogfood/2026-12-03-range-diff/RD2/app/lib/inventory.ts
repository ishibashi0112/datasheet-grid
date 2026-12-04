// 在庫の行の型とデータの生成(サーバーでもクライアントでも使う。関数は含まない値だけ)
export type Warehouse = 'Tokyo' | 'Osaka' | 'Nagoya' | 'Fukuoka' | 'Sapporo';

export type Item = {
  sku: string;
  name: string;
  nameJa: string;
  warehouse: Warehouse;
  qty: number | null;
  unitPrice: number | null;
  updatedAt: string; // 'YYYY-MM-DD'
};

export const WAREHOUSES: Warehouse[] = ['Tokyo', 'Osaka', 'Nagoya', 'Fukuoka', 'Sapporo'];

const PRODUCTS: [string, string][] = [
  ['Ballpoint pen 0.5mm', 'ボールペン 0.5mm'],
  ['Mechanical pencil', 'シャープペンシル'],
  ['A4 copy paper (500)', 'A4 コピー用紙 500枚'],
  ['Stapler', 'ホッチキス'],
  ['Clear folder', 'クリアファイル'],
  ['Sticky notes', '付箋'],
  ['Highlighter yellow', '蛍光ペン 黄'],
  ['Correction tape', '修正テープ'],
  ['Envelope long #3', '長形3号 封筒'],
  ['Cardboard box M', '段ボール箱 M'],
  ['Packing tape', '梱包用テープ'],
  ['Bubble wrap roll', 'エアキャップ'],
  ['Label printer tape', 'ラベルテープ'],
  ['USB flash drive 32GB', 'USB メモリ 32GB'],
  ['Desk calendar', '卓上カレンダー'],
  ['Notebook B5', 'ノート B5'],
  ['Scissors', 'はさみ'],
  ['Glue stick', 'スティックのり'],
  ['File box', 'ファイルボックス'],
  ['Whiteboard marker', 'ホワイトボードマーカー'],
];
const VARIANTS: [string, string][] = [
  ['black', '黒'],
  ['blue', '青'],
  ['red', '赤'],
  ['pack of 10', '10本入り'],
  ['large', '大'],
  ['small', '小'],
];

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pad = (n: number, w = 4) => String(n).padStart(w, '0');

function makeItem(i: number, rnd: () => number, month: '11' | '12'): Item {
  const [en, ja] = PRODUCTS[i % PRODUCTS.length];
  const [ven, vja] = VARIANTS[Math.floor(i / PRODUCTS.length) % VARIANTS.length];
  return {
    sku: `SKU-${pad(i + 1)}`,
    name: `${en}, ${ven}`,
    nameJa: `${ja} ${vja}`,
    warehouse: WAREHOUSES[Math.floor(rnd() * WAREHOUSES.length)],
    qty: Math.floor(rnd() * 500),
    unitPrice: Math.round((50 + rnd() * 4950) / 10) * 10,
    updatedAt: `2026-${month}-${pad(1 + Math.floor(rnd() * 28), 2)}`,
  };
}

/** 先月(11 月)の 1,200 行と今月(12 月)の行(数十のセルを変え、十数行を消し、十数行を足す) */
export function generateMonths(): { november: Item[]; december: Item[] } {
  const rnd = mulberry32(20261130);
  const november: Item[] = [];
  for (let i = 0; i < 1200; i++) november.push(makeItem(i, rnd, '11'));

  const rnd2 = mulberry32(20261231);
  const removed = new Set<number>();
  while (removed.size < 14) removed.add(Math.floor(rnd2() * 1200));
  const december: Item[] = [];
  let changedCells = 0;
  november.forEach((row, i) => {
    if (removed.has(i)) return;
    const next = { ...row };
    // 40 行ほどで数量 / 単価 / 倉庫を変える
    if (rnd2() < 0.035) {
      next.qty = Math.max(0, (row.qty ?? 0) + Math.floor((rnd2() - 0.5) * 300));
      next.updatedAt = `2026-12-${pad(1 + Math.floor(rnd2() * 3), 2)}`;
      changedCells += 2;
      if (rnd2() < 0.3) {
        next.unitPrice = Math.round(((row.unitPrice ?? 0) * (1 + (rnd2() - 0.4) * 0.3)) / 10) * 10;
        changedCells++;
      }
      if (rnd2() < 0.15) {
        next.warehouse = WAREHOUSES[(WAREHOUSES.indexOf(row.warehouse) + 1) % WAREHOUSES.length];
        changedCells++;
      }
    }
    december.push(next);
  });
  // 十数行を足す(新しい品番。途中にも末尾にも)
  for (let k = 0; k < 15; k++) {
    const item = makeItem(1200 + k, rnd2, '12');
    const at = k < 5 ? Math.floor(rnd2() * december.length) : december.length;
    december.splice(at, 0, item);
  }
  void changedCells;
  return { november, december };
}
