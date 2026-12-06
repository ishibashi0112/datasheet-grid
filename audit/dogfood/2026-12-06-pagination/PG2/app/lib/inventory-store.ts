import 'server-only';
import type { StockChange, StockItem, WarehouseId } from './types';
import { WAREHOUSES } from './types';

const NAMES = [
  'ステンレスボルト M8×30',
  '六角ナット M8',
  '平ワッシャー 8mm',
  '結束バンド 200mm 黒',
  '養生テープ 50mm 緑',
  '軍手 Lサイズ',
  '段ボール箱 60サイズ',
  'エアキャップ 600mm×42m',
  'ストレッチフィルム 500mm',
  'PPバンド 15mm 白',
  'Safety gloves (nitrile) M',
  'Pallet label A5',
  'Cable tie 300mm natural',
  'コンテナ折りたたみ 50L',
  '台車 ハンドトラック 150kg',
  'Barcode label roll 40×30',
];

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function build(): StockItem[] {
  const rand = seeded(42);
  const rows: StockItem[] = [];
  for (let i = 0; i < 2000; i++) {
    const wh = WAREHOUSES[Math.floor(rand() * WAREHOUSES.length)]!.value;
    const name = NAMES[i % NAMES.length]!;
    const month = 1 + Math.floor(rand() * 11);
    const day = 1 + Math.floor(rand() * 28);
    rows.push({
      id: `SKU-${String(i + 1).padStart(5, '0')}`,
      name: `${name}`,
      warehouse: wh,
      qty: Math.floor(rand() * 500),
      unitPrice: Math.round(rand() * 5000) + 50,
      updatedAt: `2026-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    });
  }
  return rows;
}

type Store = { rows: StockItem[]; saves: { at: string; changes: StockChange[] }[] };
const g = globalThis as unknown as { __inventory?: Store };
function store(): Store {
  if (!g.__inventory) g.__inventory = { rows: build(), saves: [] };
  return g.__inventory;
}

export function listStock(warehouse: WarehouseId | 'all'): StockItem[] {
  const rows = store().rows;
  return warehouse === 'all' ? rows : rows.filter((r) => r.warehouse === warehouse);
}

export function applyStockChanges(changes: StockChange[]): number {
  const s = store();
  const today = new Date().toISOString().slice(0, 10);
  const byId = new Map(s.rows.map((r, i) => [r.id, i] as const));
  let n = 0;
  for (const change of changes) {
    const idx = byId.get(change.id);
    if (idx === undefined) continue;
    const prev = s.rows[idx]!;
    s.rows[idx] = { ...prev, ...change, updatedAt: today };
    n++;
  }
  s.saves.push({ at: new Date().toISOString(), changes });
  return n;
}

export function saveLog() {
  return store().saves;
}

export function resetStore() {
  g.__inventory = { rows: build(), saves: [] };
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// x-sim-fail: '1' = always fail, '0' = never, otherwise 1 in 5
export function shouldFail(req: Request): boolean {
  const h = req.headers.get('x-sim-fail');
  if (h === '1') return true;
  if (h === '0') return false;
  return Math.random() < 0.2;
}
