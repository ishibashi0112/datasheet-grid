export type WarehouseId = 'tokyo' | 'osaka' | 'nagoya' | 'fukuoka' | 'sapporo';

export const WAREHOUSES: { value: WarehouseId; label: string }[] = [
  { value: 'tokyo', label: 'Tokyo DC' },
  { value: 'osaka', label: 'Osaka DC' },
  { value: 'nagoya', label: 'Nagoya DC' },
  { value: 'fukuoka', label: 'Fukuoka DC' },
  { value: 'sapporo', label: 'Sapporo DC' },
];

export type StockItem = {
  id: string; // SKU
  name: string;
  warehouse: WarehouseId;
  qty: number | null;
  unitPrice: number | null;
  updatedAt: string; // YYYY-MM-DD
};

export type StockChange = Pick<StockItem, 'id'> & Partial<Omit<StockItem, 'id' | 'updatedAt'>>;
