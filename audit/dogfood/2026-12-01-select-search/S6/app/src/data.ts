import type { GridSelectEditorOption } from '@ishibashi0112/spreadsheet-grid';

// 再現できる乱数(mulberry32)
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Category = 'purchase' | 'machined' | 'outsourced' | 'supplied';

export const CATEGORY_OPTIONS: GridSelectEditorOption[] = [
  { value: 'purchase', label: '購入品' },
  { value: 'machined', label: '社内加工' },
  { value: 'outsourced', label: '外注加工' },
  { value: 'supplied', label: '支給品' },
];
export const categoryLabel = new Map(CATEGORY_OPTIONS.map((o) => [o.value, o.label]));

export const UNITS = ['個', '台', '本', '枚', '組', 'セット', 'm', 'mm', 'kg', 'g', 'L', '式', '巻', '箱'] as const;
export const UNIT_OPTIONS: GridSelectEditorOption[] = UNITS.map((u) => ({ value: u, label: u }));

export type Part = {
  code: string;
  name: string;
  spec: string;
  reading: string;
  unit: string;
  supplier: string;
  category: Category;
  price: number;
};

export type Supplier = { code: string; name: string; reading: string; pref: string };

// 部品の基本名(漢字 / カタカナ・読みがな・単位・区分)
const PART_BASES: [string, string, string, Category][] = [
  ['六角ボルト', 'ろっかくぼると', '本', 'purchase'],
  ['六角穴付きボルト', 'ろっかくあなつきぼると', '本', 'purchase'],
  ['皿小ねじ', 'さらこねじ', '本', 'purchase'],
  ['六角ナット', 'ろっかくなっと', '個', 'purchase'],
  ['平座金', 'ひらざがね', '個', 'purchase'],
  ['ばね座金', 'ばねざがね', '個', 'purchase'],
  ['深溝玉軸受', 'ふかみぞたまじくうけ', '個', 'purchase'],
  ['Oリング', 'おーりんぐ', '個', 'purchase'],
  ['平行ピン', 'へいこうぴん', '本', 'purchase'],
  ['止め輪', 'とめわ', '個', 'purchase'],
  ['圧縮ばね', 'あっしゅくばね', '個', 'purchase'],
  ['引張ばね', 'ひっぱりばね', '個', 'purchase'],
  ['電磁弁', 'でんじべん', '個', 'purchase'],
  ['管継手', 'かんつぎて', '個', 'purchase'],
  ['ケーブル', 'けーぶる', 'm', 'purchase'],
  ['端子台', 'たんしだい', '個', 'purchase'],
  ['近接センサ', 'きんせつせんさ', '個', 'purchase'],
  ['リレー', 'りれー', '個', 'purchase'],
  ['ブレーカ', 'ぶれーか', '個', 'purchase'],
  ['ヒューズ', 'ひゅーず', '個', 'purchase'],
  ['平歯車', 'ひらはぐるま', '個', 'machined'],
  ['プーリ', 'ぷーり', '個', 'machined'],
  ['タイミングベルト', 'たいみんぐべると', '本', 'purchase'],
  ['駆動軸', 'くどうじく', '本', 'machined'],
  ['筐体', 'きょうたい', '個', 'outsourced'],
  ['取付金具', 'とりつけかなぐ', '個', 'machined'],
  ['銘板', 'めいばん', '枚', 'outsourced'],
  ['ゴム脚', 'ごむあし', '個', 'purchase'],
  ['ガスケット', 'がすけっと', '枚', 'purchase'],
  ['蝶番', 'ちょうつがい', '個', 'purchase'],
  ['取っ手', 'とって', '個', 'purchase'],
  ['保護カバー', 'ほごかばー', '個', 'outsourced'],
  ['制御基板', 'せいぎょきばん', '枚', 'supplied'],
  ['コネクタ', 'こねくた', '個', 'purchase'],
  ['抵抗器', 'ていこうき', '個', 'purchase'],
  ['コンデンサ', 'こんでんさ', '個', 'purchase'],
  ['ギヤードモータ', 'ぎやーどもーた', '台', 'purchase'],
  ['減速機', 'げんそくき', '台', 'purchase'],
  ['エアシリンダ', 'えあしりんだ', '本', 'purchase'],
  ['鋼板', 'こうはん', '枚', 'purchase'],
  ['アルミ板', 'あるみいた', '枚', 'purchase'],
  ['丸棒', 'まるぼう', '本', 'purchase'],
  ['角パイプ', 'かくぱいぷ', '本', 'purchase'],
  ['塗料', 'とりょう', 'kg', 'purchase'],
  ['接着剤', 'せっちゃくざい', 'g', 'purchase'],
  ['梱包材', 'こんぽうざい', '式', 'supplied'],
  ['結束バンド', 'けっそくばんど', '本', 'purchase'],
  ['熱収縮チューブ', 'ねつしゅうしゅくちゅーぶ', 'm', 'purchase'],
  ['スペーサ', 'すぺーさ', '個', 'machined'],
  ['カラー', 'からー', '個', 'machined'],
];

const SIZES = ['M3×8', 'M3×12', 'M4×10', 'M4×16', 'M5×12', 'M5×20', 'M6×15', 'M6×25', 'M8×20', 'M8×30', 'M10×25', 'M10×40', 'M12×30', 'M12×50', 'M16×40', 'φ6', 'φ10', 'φ20', 't1.6', 't3.2'];
const MATERIALS = ['SS400', 'S45C', 'SUS304', 'SUS316', 'A5052', 'C3604', 'POM', 'NBR', 'PA66', 'SCM435'];
const FINISHES = ['生地', '三価クロメート', 'ユニクロ', 'アルマイト', '黒染め'];

const SURNAMES: [string, string][] = [
  ['山田', 'やまだ'], ['佐藤', 'さとう'], ['鈴木', 'すずき'], ['高橋', 'たかはし'], ['田中', 'たなか'],
  ['伊藤', 'いとう'], ['渡辺', 'わたなべ'], ['中村', 'なかむら'], ['小林', 'こばやし'], ['加藤', 'かとう'],
  ['吉田', 'よしだ'], ['山本', 'やまもと'], ['松本', 'まつもと'], ['井上', 'いのうえ'], ['木村', 'きむら'],
  ['東海', 'とうかい'], ['北陸', 'ほくりく'], ['中部', 'ちゅうぶ'], ['関東', 'かんとう'], ['浪速', 'なにわ'],
];
const SUFFIXES: [string, string][] = [
  ['製作所', 'せいさくしょ'], ['精工', 'せいこう'], ['工業', 'こうぎょう'], ['商事', 'しょうじ'], ['電機', 'でんき'],
  ['金属', 'きんぞく'], ['機工', 'きこう'], ['産業', 'さんぎょう'], ['化成', 'かせい'], ['ゴム工業', 'ごむこうぎょう'],
  ['螺子', 'ねじ'], ['ベアリング', 'べありんぐ'], ['興産', 'こうさん'], ['技研', 'ぎけん'], ['物産', 'ぶっさん'],
  ['鋼材', 'こうざい'], ['塗装', 'とそう'], ['電子', 'でんし'], ['発條', 'はつじょう'], ['工機', 'こうき'],
];
const PREFS = ['東京都', '愛知県', '大阪府', '神奈川県', '静岡県', '岐阜県', '兵庫県', '埼玉県', '福岡県', '新潟県'];

export const SUPPLIERS: Supplier[] = [];
{
  let i = 1;
  for (const [s, sr] of SURNAMES) {
    for (const [f, fr] of SUFFIXES) {
      SUPPLIERS.push({ code: `S-${String(i).padStart(4, '0')}`, name: `${s}${f}`, reading: `${sr}${fr}`, pref: PREFS[i % PREFS.length]! });
      i++;
    }
  }
}
export const SUPPLIER_OPTIONS: GridSelectEditorOption[] = SUPPLIERS.map((s) => ({
  value: s.code,
  label: s.name,
  description: `${s.code}・${s.pref}`,
  searchText: s.reading,
}));
export const supplierName = new Map(SUPPLIERS.map((s) => [s.code, s.name]));

// 部品 50,000 件 = 50 基本名 × 20 サイズ × 10 材質 × 5 仕上げ
export const PARTS: Part[] = [];
{
  const r = rng(42);
  let n = 1;
  for (const [base, reading, unit, category] of PART_BASES) {
    for (const size of SIZES) {
      for (const mat of MATERIALS) {
        for (const fin of FINISHES) {
          PARTS.push({
            code: `P-${String(n).padStart(6, '0')}`,
            name: `${base} ${size}`,
            spec: `${mat} ${fin}`,
            reading,
            unit,
            category,
            supplier: SUPPLIERS[Math.floor(r() * SUPPLIERS.length)]!.code,
            price: Math.round((r() * 2000 + 5) * 10) / 10,
          });
          n++;
        }
      }
    }
  }
}
export const partByCode = new Map(PARTS.map((p) => [p.code, p]));
export const PART_OPTIONS: GridSelectEditorOption[] = PARTS.map((p) => ({
  value: p.code,
  label: p.name,
  description: p.spec,
  searchText: p.reading,
  data: p,
}));

export type Product = { code: string; name: string; reading: string };
const PRODUCT_NAMES: [string, string][] = [
  ['ベルトコンベヤ', 'べるとこんべや'], ['ローラコンベヤ', 'ろーらこんべや'], ['昇降テーブル', 'しょうこうてーぶる'],
  ['自動倉庫ユニット', 'じどうそうこゆにっと'], ['搬送台車', 'はんそうだいしゃ'], ['ピッキング棚', 'ぴっきんぐだな'],
  ['ねじ締めロボット', 'ねじしめろぼっと'], ['検査装置', 'けんさそうち'], ['包装機', 'ほうそうき'], ['計量器', 'けいりょうき'],
];
export const PRODUCTS: Product[] = [];
PRODUCT_NAMES.forEach(([n, r], i) => {
  for (const v of ['A', 'B', 'C']) {
    PRODUCTS.push({ code: `PRD-${String(i + 1).padStart(2, '0')}${v}`, name: `${n} ${v}型`, reading: r });
  }
});
export const PRODUCT_OPTIONS: GridSelectEditorOption[] = PRODUCTS.map((p) => ({
  value: p.code,
  label: p.name,
  description: p.code,
  searchText: p.reading,
}));
export const productName = new Map(PRODUCTS.map((p) => [p.code, p.name]));

export type BomRow = {
  id: string;
  product: string;
  lineNo: number;
  partCode: string | null;
  spec: string;
  unit: string;
  supplier: string | null;
  category: Category | null;
  unitPrice: number | null;
  qty: number | null;
  note: string;
};

let idSeq = 0;
export function newRowId() {
  idSeq++;
  return `r${idSeq}`;
}

export function makeRows(): BomRow[] {
  const r = rng(7);
  const rows: BomRow[] = [];
  for (const product of PRODUCTS) {
    const lines = 30 + Math.floor(r() * 30);
    for (let i = 1; i <= lines; i++) {
      const part = PARTS[Math.floor(r() * PARTS.length)]!;
      rows.push({
        id: newRowId(),
        product: product.code,
        lineNo: i * 10,
        partCode: part.code,
        spec: part.spec,
        unit: part.unit,
        supplier: part.supplier,
        category: part.category,
        unitPrice: part.price,
        qty: 1 + Math.floor(r() * 12),
        note: r() < 0.1 ? '設計変更 ECN-' + (1000 + Math.floor(r() * 9000)) : '',
      });
    }
  }
  return rows;
}
