export type PartStatus = '在庫あり' | '残少' | '欠品' | '廃番';

export interface Part {
  id: number;
  code: string;
  name: string;
  category: string;
  price: number | null;
  stock: number | null;
  arrival: string | null; // 'YYYY-MM-DD'
  status: PartStatus;
  supplier: string;
  memo: string;
}

export interface Supplier {
  name: string;
  kana: string;
  code: string;
}

export const SUPPLIERS: Supplier[] = [
  { name: '山田製作所', kana: 'やまだせいさくしょ', code: 'S-101' },
  { name: '東邦精機', kana: 'とうほうせいき', code: 'S-102' },
  { name: '北陸ベアリング', kana: 'ほくりくべありんぐ', code: 'S-103' },
  { name: '大阪スプリング工業', kana: 'おおさかすぷりんぐこうぎょう', code: 'S-104' },
  { name: 'ミドリ電装', kana: 'みどりでんそう', code: 'S-105' },
  { name: '佐藤ケーブル', kana: 'さとうけーぶる', code: 'S-106' },
  { name: 'Acme Parts', kana: 'あくめぱーつ', code: 'S-201' },
];

const CATEGORY_DEFS: { category: string; prefix: string; names: string[]; price: [number, number] }[] = [
  { category: '締結部品', prefix: 'BT', names: ['六角ボルト M6×20', '六角ボルト M8×30', '六角穴付きボルト M5×12', 'ナイロンナット M6', '六角ナット M8', '平ワッシャー M8', 'スプリングワッシャー M6', '蝶ボルト M5'], price: [8, 900] },
  { category: '軸受', prefix: 'BR', names: ['深溝玉軸受 6202', '深溝玉軸受 6204ZZ', 'ピロー形ユニット UCP205', 'リニアブッシュ LM12UU', 'スラスト軸受 51104'], price: [400, 12000] },
  { category: 'ばね', prefix: 'SP', names: ['圧縮ばね φ10', '引張ばね φ8', 'ねじりばね 90°', '皿ばね φ20'], price: [30, 1500] },
  { category: '電装', prefix: 'EL', names: ['近接センサー M12', '光電センサー 拡散反射', 'ステッピングモーター 42mm', 'DCモーター 24V', 'リレー 24VDC', 'LED 表示灯 赤'], price: [800, 80000] },
  { category: '配線', prefix: 'CB', names: ['ケーブル VCTF 0.75sq', 'コネクタ 4P', '圧着端子 R1.25-4', '結束バンド 150mm', 'Cable Gland PG9'], price: [5, 6000] },
];

const STATUSES: PartStatus[] = ['在庫あり', '在庫あり', '在庫あり', '残少', '欠品', '廃番'];
const MEMOS = ['', '', '', '取り寄せ品', '代替品あり', '棚 A-3', '検品待ち', '単価改定予定', '要確認'];

// 決まった並びの乱数(リロードしても同じデータ)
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

function pad(n: number, width: number) {
  return String(n).padStart(width, '0');
}

export function generateParts(count = 3000): Part[] {
  const rand = mulberry32(20261207);
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(rand() * list.length)] as T;
  const parts: Part[] = [];
  const counters: Record<string, number> = {};
  for (let i = 0; i < count; i += 1) {
    const def = pick(CATEGORY_DEFS);
    counters[def.prefix] = (counters[def.prefix] ?? 0) + 1;
    const [lo, hi] = def.price;
    const price = rand() < 0.03 ? null : Math.round(lo + rand() * (hi - lo));
    const stock = rand() < 0.03 ? null : Math.floor(rand() < 0.1 ? 0 : rand() * 5000);
    const month = 1 + Math.floor(rand() * 12);
    const day = 1 + Math.floor(rand() * 28);
    const arrival = rand() < 0.04 ? null : `2026-${pad(month, 2)}-${pad(day, 2)}`;
    parts.push({
      id: i + 1,
      code: `${def.prefix}-${pad(counters[def.prefix]!, 4)}`,
      name: pick(def.names),
      category: def.category,
      price,
      stock,
      arrival,
      status: pick(STATUSES),
      supplier: pick(SUPPLIERS).name,
      memo: pick(MEMOS),
    });
  }
  return parts;
}
