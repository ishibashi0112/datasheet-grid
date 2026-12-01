// 商品マスタの擬似データ(3,000 件)と、仕入先・分類のマスタ。
export type Currency = 'JPY' | 'USD' | 'EUR' | 'CNY';

export type Product = {
  id: string; // 品番(主キー)
  name: string;
  category: string;
  supplierId: string;
  supplierCode: string;
  currency: Currency;
  price: number | null;
  stock: number | null;
  active: boolean;
  memo: string;
  updatedAt: string;
};

export type Supplier = {
  id: string;
  name: string;
  kana: string;
  code: string;
  currency: Currency;
  city: string;
};

export const categories = [
  { value: 'fastener', label: '締結部品' },
  { value: 'bearing', label: '軸受' },
  { value: 'tool', label: '工具' },
  { value: 'electric', label: '電気部品' },
  { value: 'pneumatic', label: '空圧機器' },
  { value: 'safety', label: '安全用品' },
  { value: 'chemical', label: '化学製品' },
  { value: 'packing', label: '梱包資材' },
] as const;

const companyPrefix = [
  ['東京', 'とうきょう'], ['大阪', 'おおさか'], ['名古屋', 'なごや'], ['福岡', 'ふくおか'], ['札幌', 'さっぽろ'],
  ['横浜', 'よこはま'], ['神戸', 'こうべ'], ['京都', 'きょうと'], ['仙台', 'せんだい'], ['広島', 'ひろしま'],
  ['北陸', 'ほくりく'], ['中部', 'ちゅうぶ'], ['関東', 'かんとう'], ['九州', 'きゅうしゅう'], ['四国', 'しこく'],
] as const;
const companySuffix = [
  ['精工', 'せいこう'], ['商事', 'しょうじ'], ['工業', 'こうぎょう'], ['産業', 'さんぎょう'], ['製作所', 'せいさくしょ'],
  ['機材', 'きざい'], ['化成', 'かせい'], ['電機', 'でんき'],
] as const;

const overseas: Array<[string, string, Currency, string]> = [
  ['Acme Industrial Supply', 'あくめ', 'USD', 'Chicago'],
  ['Pacific Fasteners Inc.', 'ぱしふぃっく', 'USD', 'Seattle'],
  ['Müller Werkzeug GmbH', 'みゅらー', 'EUR', 'Stuttgart'],
  ['Rossi Meccanica S.p.A.', 'ろっし', 'EUR', 'Milano'],
  ['深圳精密五金有限公司', 'しんせん', 'CNY', '深圳'],
  ['上海机电贸易有限公司', 'しゃんはい', 'CNY', '上海'],
];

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

function buildSuppliers(): Supplier[] {
  const list: Supplier[] = [];
  let n = 1;
  for (const [p, pk] of companyPrefix) {
    for (const [s, sk] of companySuffix) {
      if ((n * 7) % 3 === 0) {
        n += 1;
        continue;
      }
      list.push({
        id: `S${String(n).padStart(4, '0')}`,
        name: `${p}${s}株式会社`,
        kana: `${pk}${sk}`,
        code: `V-${String(1000 + n)}`,
        currency: 'JPY',
        city: p,
      });
      n += 1;
    }
  }
  for (const [name, kana, currency, city] of overseas) {
    list.push({ id: `S${String(n).padStart(4, '0')}`, name, kana, code: `V-${String(1000 + n)}`, currency, city });
    n += 1;
  }
  return list;
}

export const suppliers: Supplier[] = buildSuppliers();
export const supplierById = new Map(suppliers.map((s) => [s.id, s]));

const productWords: Record<string, string[]> = {
  fastener: ['六角ボルト', '六角ナット', '平座金', 'ばね座金', '皿小ねじ', '寸切ボルト', '蝶ナット', 'アンカーボルト'],
  bearing: ['深溝玉軸受', 'ピロー形ユニット', '針状ころ軸受', 'スラスト軸受', 'リニアブッシュ'],
  tool: ['ラチェットレンチ', 'トルクレンチ', 'ニッパー', 'ドライバーセット', '六角棒スパナ', 'ノギス'],
  electric: ['リレー', '端子台', 'ブレーカー', 'ケーブル', '圧着端子', 'スイッチ', '近接センサ'],
  pneumatic: ['エアシリンダ', '電磁弁', 'ワンタッチ継手', 'エアフィルタ', 'レギュレータ'],
  safety: ['保護メガネ', '安全手袋', '耳栓', '防塵マスク', 'ヘルメット'],
  chemical: ['切削油', '防錆スプレー', '接着剤', 'グリス', '脱脂洗浄剤'],
  packing: ['段ボール箱', 'ストレッチフィルム', '緩衝材', 'クラフトテープ', 'PP バンド'],
};
const sizes = ['M3', 'M4', 'M5', 'M6', 'M8', 'M10', 'M12', 'S', 'M', 'L', '100mm', '200mm', '1L', '18L', '50本入', '100枚入'];
const memos = ['', '', '', '', '', '', '', '廃番予定(2027年3月)', '価格改定の交渉中', '代替品あり: 別品番を確認', '最低発注数 10'];

export function buildProducts(count = 3000): Product[] {
  const rnd = mulberry32(20261201);
  const rows: Product[] = [];
  for (let i = 0; i < count; i += 1) {
    const cat = categories[Math.floor(rnd() * categories.length)]!;
    const words = productWords[cat.value]!;
    const word = words[Math.floor(rnd() * words.length)]!;
    const size = sizes[Math.floor(rnd() * sizes.length)]!;
    const supplier = suppliers[Math.floor(rnd() * suppliers.length)]!;
    const price = Math.round(rnd() * 20000) + 10;
    rows.push({
      id: `P-${String(i + 1).padStart(5, '0')}`,
      name: `${word} ${size}`,
      category: cat.value,
      supplierId: supplier.id,
      supplierCode: supplier.code,
      currency: supplier.currency,
      price: supplier.currency === 'JPY' ? price : Math.round(price / 15) / 10,
      stock: Math.floor(rnd() * 500),
      active: rnd() > 0.15,
      memo: memos[Math.floor(rnd() * memos.length)]!,
      updatedAt: '2026-11-30',
    });
  }
  return rows;
}
