export type Slot = {
  id: string;
  date: string; // YYYY-MM-DD
  warehouse: string;
  kind: 'work' | 'closed';
  time: string;
  item: string;
  qty: number | null;
  staff: string;
  note: string;
};

const WAREHOUSES = ['東京第一倉庫', '大阪南倉庫'];
const STAFF = ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺'];
const ITEMS = ['ボルト M8', 'ナット M8', 'ベアリング 6204', '配管 20A', 'センサー S-1', 'モーター 0.4kW'];
const TIMES = ['09:00-11:00', '11:00-13:00', '14:00-16:00'];

export function makeSlots(): Slot[] {
  const rows: Slot[] = [];
  let n = 0;
  for (let d = 1; d <= 10; d++) {
    const date = `2026-12-${String(d).padStart(2, '0')}`;
    for (const [w, warehouse] of WAREHOUSES.entries()) {
      if ((d + w) % 6 === 0) {
        rows.push({ id: `s${++n}`, date, warehouse, kind: 'closed', time: '', item: '', qty: null, staff: '', note: '棚卸しのため休業' });
        continue;
      }
      const count = 1 + ((d * 3 + w) % 3);
      for (let i = 0; i < count; i++) {
        rows.push({
          id: `s${++n}`,
          date,
          warehouse,
          kind: 'work',
          time: TIMES[i]!,
          item: ITEMS[(d + i + w) % ITEMS.length]!,
          qty: ((d * 7 + i * 13 + w * 5) % 40) + 1,
          staff: STAFF[(d + i * 2 + w) % STAFF.length]!,
          note: '',
        });
      }
    }
  }
  return rows;
}
