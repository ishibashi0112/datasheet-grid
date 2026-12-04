// 列定義(クライアントとサーバーの両方で使う。'use client' を付けない)
import type { GridColumn } from '@ishibashi0112/spreadsheet-grid';
import { STATUSES, WAREHOUSES, type Item } from './inventory';

const yen = (value: unknown) => (typeof value === 'number' ? `${value.toLocaleString('ja-JP')} 円` : String(value ?? ''));
const warehouseLabel = new Map<string, string>(WAREHOUSES.map((o) => [o.value, o.label]));
const statusLabel = new Map<string, string>(STATUSES.map((o) => [o.value, o.label]));

export const inventoryColumns: GridColumn<Item>[] = [
  { key: 'code', title: '品番', width: 100, readOnly: true, filterType: 'text', pinned: 'left' },
  { key: 'name', title: '品名', width: 260, filterType: 'text' },
  { key: 'warehouse', title: '倉庫', width: 100, filterType: 'select', editor: { type: 'select', options: WAREHOUSES }, valueFormatter: ({ value }) => warehouseLabel.get(String(value)) ?? String(value ?? '') },
  { key: 'stock', title: '在庫数', width: 100, filterType: 'number', editor: { type: 'number', min: 0, integer: true }, validationMode: 'reject' },
  { key: 'price', title: '単価', width: 120, filterType: 'number', editor: { type: 'number', min: 0 }, valueFormatter: ({ value }) => yen(value) },
  { key: 'status', title: '状態', width: 110, filterType: 'select', editor: { type: 'select', options: STATUSES }, valueFormatter: ({ value }) => statusLabel.get(String(value)) ?? String(value ?? '') },
  { key: 'cost', title: '原価', width: 120, filterType: 'number', editor: { type: 'number', min: 0 }, valueFormatter: ({ value }) => yen(value) },
];

export const inventoryToolOptions = {
  name: 'inventory',
  description: '商品の在庫の表',
  columnHints: { stock: '個', price: '円・税抜', code: '品番は C-1234 の形', cost: false as const },
  readRows: true,
  readSelection: true,
  editCells: true,
};
