// 部品倉庫の在庫データ(決まった種から作るので、何度開いても同じ)

export type Item = {
  id: string;
  code: string;
  name: string;
  category: string;
  tags: string[];
  qty: number | null;
  price: number | null;
  arrival: string | null; // YYYY-MM-DD
  receivedAt: string | null; // HH:mm
  active: boolean;
  supplier: string;
  memo: string;
};

export type LabelOrItem = Item | { id: string; kind: 'label'; title: string };

export type BomRow = {
  id: string;
  parentId: string | null;
  name: string;
  code: string;
  qty: number | null;
  price: number | null;
  memo: string;
};

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const CATEGORIES = [
  { value: 'bolt', label: 'ボルト', searchText: 'ぼると' },
  { value: 'nut', label: 'ナット', searchText: 'なっと' },
  { value: 'washer', label: 'ワッシャー', searchText: 'わっしゃー' },
  { value: 'bearing', label: 'ベアリング', searchText: 'べありんぐ' },
  { value: 'spring', label: 'ばね', searchText: 'ばね スプリング' },
  { value: 'gear', label: '歯車', searchText: 'はぐるま ギア' },
  { value: 'belt', label: 'ベルト', searchText: 'べると' },
  { value: 'sensor', label: 'センサー', searchText: 'せんさー' },
  { value: 'motor', label: 'モーター', searchText: 'もーたー' },
  { value: 'cable', label: 'ケーブル', searchText: 'けーぶる' },
  { value: 'switch', label: 'スイッチ', searchText: 'すいっち' },
  { value: 'relay', label: 'リレー', searchText: 'りれー' },
  { value: 'fuse', label: 'ヒューズ', searchText: 'ひゅーず' },
  { value: 'pipe', label: '配管', searchText: 'はいかん パイプ' },
  { value: 'valve', label: 'バルブ', searchText: 'ばるぶ' },
  { value: 'seal', label: 'シール材', searchText: 'しーるざい' },
  { value: 'tool', label: '工具', searchText: 'こうぐ' },
  { value: 'paint', label: '塗料', searchText: 'とりょう' },
  { value: 'filter', label: 'フィルター', searchText: 'ふぃるたー' },
  { value: 'pump', label: 'ポンプ', searchText: 'ぽんぷ' },
] as const;

export const TAGS = [
  { value: 'urgent', label: '至急' },
  { value: 'fragile', label: '割れ物' },
  { value: 'heavy', label: '重量物' },
  { value: 'cold', label: '要冷蔵' },
  { value: 'import', label: '輸入品' },
];

const SUPPLIERS = ['東京精工', '大阪金属', '名古屋部品', '福岡電機', '札幌商事', '横浜産業', '神戸工業'];
const ADJ = ['標準', '強化', '小型', '大型', '耐熱', '防錆', '高精度', '軽量'];
const MEMOS = [
  '',
  '',
  '棚 A-3 に保管',
  '次回の発注は 3 月',
  '検品で傷あり。返品の相談中',
  '在庫が少ないので注意。担当の佐藤さんに連絡すること。代わりの品番は B-204 か B-205。',
  '',
  '仕入れ先の都合で納期が遅れる見込み',
];

export function makeItems(count: number, seed = 42): Item[] {
  const rand = mulberry32(seed);
  const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rand() * arr.length)]!;
  const rows: Item[] = [];
  for (let i = 0; i < count; i++) {
    const cat = pick(CATEGORIES);
    const tagCount = Math.floor(rand() * 3);
    const tags: string[] = [];
    for (let t = 0; t < tagCount; t++) {
      const tag = pick(TAGS).value;
      if (!tags.includes(tag)) tags.push(tag);
    }
    const month = 1 + Math.floor(rand() * 12);
    const day = 1 + Math.floor(rand() * 28);
    const hour = 8 + Math.floor(rand() * 10);
    const minute = Math.floor(rand() * 4) * 15;
    rows.push({
      id: `it-${i + 1}`,
      code: `${cat.value.slice(0, 2).toUpperCase()}-${String(1000 + i).padStart(5, '0')}`,
      name: `${pick(ADJ)}${cat.label} ${1 + Math.floor(rand() * 40)}号`,
      category: cat.value,
      tags: TAGS.map((t) => t.value).filter((v) => tags.includes(v)),
      qty: rand() < 0.05 ? null : Math.floor(rand() * 500),
      price: Math.round((50 + rand() * 9950) / 10) * 10,
      arrival: rand() < 0.08 ? null : `2026-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      receivedAt: rand() < 0.1 ? null : `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
      active: rand() > 0.15,
      supplier: pick(SUPPLIERS),
      memo: pick(MEMOS),
    });
  }
  return rows;
}

/** 仕入れ先ごとの見出し行をはさんだ行 */
export function makeLabeledItems(count: number): LabelOrItem[] {
  const items = makeItems(count, 7).sort((a, b) => a.supplier.localeCompare(b.supplier, 'ja') || a.id.localeCompare(b.id));
  const out: LabelOrItem[] = [];
  let current = '';
  for (const item of items) {
    if (item.supplier !== current) {
      current = item.supplier;
      out.push({ id: `label-${current}`, kind: 'label', title: `仕入れ先: ${current}` });
    }
    out.push(item);
  }
  return out;
}

/** 部品表(製品 → ユニット → 部品) */
export function makeBom(): BomRow[] {
  const rand = mulberry32(99);
  const rows: BomRow[] = [];
  const products = ['搬送ロボット R-1', '包装機 P-200', '検査装置 K-5'];
  let n = 0;
  for (const product of products) {
    const pid = `bom-${++n}`;
    rows.push({ id: pid, parentId: null, name: product, code: `PRD-${n}`, qty: 1, price: null, memo: '' });
    for (let u = 0; u < 4; u++) {
      const uid = `bom-${++n}`;
      rows.push({ id: uid, parentId: pid, name: `${['駆動', '制御', '外装', '電源'][u]}ユニット`, code: `UNT-${n}`, qty: 1, price: null, memo: '' });
      const parts = 3 + Math.floor(rand() * 4);
      for (let p = 0; p < parts; p++) {
        const id = `bom-${++n}`;
        rows.push({
          id,
          parentId: uid,
          name: `部品 ${CATEGORIES[Math.floor(rand() * CATEGORIES.length)]!.label}`,
          code: `PRT-${n}`,
          qty: 1 + Math.floor(rand() * 8),
          price: Math.round((100 + rand() * 4900) / 10) * 10,
          memo: p === 0 ? '標準品' : '',
        });
      }
    }
  }
  return rows;
}

export const categoryLabel = (value: unknown) =>
  CATEGORIES.find((c) => c.value === value)?.label ?? (value == null ? '' : String(value));
