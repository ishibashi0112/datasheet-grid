// 在庫の棚卸しのデータ(倉庫 × 品目)。
export type StockRow = {
  id: string; // `${倉庫コード}-${品番}`
  warehouse: string;
  sku: string;
  name: string;
  category: string;
  location: string; // 棚番
  bookQty: number; // 帳簿の在庫(出荷・入荷でほかの人が変える)
  countQty: number | null; // 実棚の数(棚卸しで数えた数)
  counter: string; // 担当
  checked: boolean; // 確認済み
  note: string;
  updatedBy: string;
};

export const WAREHOUSES = [
  { code: 'TK1', name: '東京第1倉庫' },
  { code: 'TK2', name: '東京第2倉庫' },
  { code: 'YKH', name: '横浜倉庫' },
  { code: 'CHB', name: '千葉倉庫' },
  { code: 'STM', name: '埼玉倉庫' },
  { code: 'NGY', name: '名古屋倉庫' },
  { code: 'OSK', name: '大阪倉庫' },
  { code: 'KOB', name: '神戸倉庫' },
  { code: 'FUK', name: '福岡倉庫' },
  { code: 'SPR', name: '札幌倉庫' },
] as const;

export const COUNTERS = ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村', '小林', '加藤'];

const CATEGORIES = ['金物', '梱包資材', '事務用品', '電材', '工具', '化成品', '衛生用品'] as const;
const NAMES: Record<(typeof CATEGORIES)[number], string[]> = {
  金物: ['六角ボルト', '六角ナット', '平座金', 'ばね座金', '木ねじ', 'タッピンねじ', '蝶ナット', 'アンカーボルト'],
  梱包資材: ['段ボール箱', '緩衝材シート', 'ストレッチフィルム', 'クラフトテープ', 'PPバンド', 'エアキャップ', '封筒'],
  事務用品: ['コピー用紙', 'ボールペン', 'クリアファイル', 'ホチキス針', '付箋', '油性マーカー', 'ファイルボックス'],
  電材: ['VVFケーブル', '圧着端子', '絶縁テープ', 'スイッチボックス', 'LED電球', '延長コード', 'ブレーカー'],
  工具: ['ドライバー', 'スパナ', 'ラチェットレンチ', 'ニッパー', 'メジャー', 'カッターナイフ', '六角レンチ'],
  化成品: ['潤滑スプレー', '接着剤', 'シリコンシーラント', '防錆剤', 'パーツクリーナー', 'エポキシ樹脂'],
  衛生用品: ['ニトリル手袋', 'マスク', 'アルコール消毒液', 'ペーパータオル', 'ゴミ袋', '石けん'],
};
const SPECS = ['M4×10', 'M5×16', 'M6×20', 'M8×25', 'M10×30', 'A4', 'B5', '60サイズ', '80サイズ', '100サイズ', '小', '中', '大', '500ml', '1L', '黒', '赤', '青', '50枚入', '100枚入'];

// 決まった乱数(同じ表を毎回作る)
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeItem(rand: () => number, index: number) {
  const category = CATEGORIES[index % CATEGORIES.length]!;
  const names = NAMES[category];
  const name = `${names[Math.floor(rand() * names.length)]} ${SPECS[Math.floor(rand() * SPECS.length)]}`;
  const sku = `P${String(10000 + index).padStart(6, '0')}`;
  return { sku, name, category };
}

export function makeRows(itemsPerWarehouse = 5000): StockRow[] {
  const rand = mulberry32(20261201);
  const items = Array.from({ length: itemsPerWarehouse }, (_, i) => makeItem(rand, i));
  const rows: StockRow[] = [];
  for (const wh of WAREHOUSES) {
    for (const item of items) {
      const bookQty = Math.floor(rand() * 500);
      rows.push({
        id: `${wh.code}-${item.sku}`,
        warehouse: wh.name,
        sku: item.sku,
        name: item.name,
        category: item.category,
        location: `${String.fromCharCode(65 + Math.floor(rand() * 8))}-${String(1 + Math.floor(rand() * 40)).padStart(2, '0')}-${1 + Math.floor(rand() * 5)}`,
        bookQty,
        countQty: null,
        counter: '',
        checked: false,
        note: '',
        updatedBy: 'システム',
      });
    }
  }
  return rows;
}
