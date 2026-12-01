import type { GridSelectEditorOption } from '@ishibashi0112/spreadsheet-grid';

// ---- 受注明細の行 ----
export type OrderLine = {
  id: number;
  customer: string | null; // 得意先コード
  productCode: string | null; // 品番
  productName: string;
  unit: string;
  unitPrice: number | null;
  qty: number | null;
  dueDate: string | null; // YYYY-MM-DD
  staff: string | null; // 担当(名前。候補に無い名前も入る)
  note: string;
};

let nextId = 1;
export const createEmptyLine = (): OrderLine => ({
  id: nextId++,
  customer: null,
  productCode: null,
  productName: '',
  unit: '',
  unitPrice: null,
  qty: null,
  dueDate: null,
  staff: null,
  note: '',
});

// ---- 得意先 2,000 社 ----
const PLACES: [string, string][] = [
  ['東京', 'とうきょう'], ['大阪', 'おおさか'], ['名古屋', 'なごや'], ['横浜', 'よこはま'], ['神戸', 'こうべ'],
  ['京都', 'きょうと'], ['札幌', 'さっぽろ'], ['仙台', 'せんだい'], ['広島', 'ひろしま'], ['福岡', 'ふくおか'],
  ['北九州', 'きたきゅうしゅう'], ['千葉', 'ちば'], ['埼玉', 'さいたま'], ['川崎', 'かわさき'], ['静岡', 'しずおか'],
  ['浜松', 'はままつ'], ['新潟', 'にいがた'], ['金沢', 'かなざわ'], ['岡山', 'おかやま'], ['熊本', 'くまもと'],
  ['鹿児島', 'かごしま'], ['那覇', 'なは'], ['長野', 'ながの'], ['松本', 'まつもと'], ['富山', 'とやま'],
  ['岐阜', 'ぎふ'], ['豊田', 'とよた'], ['四日市', 'よっかいち'], ['堺', 'さかい'], ['姫路', 'ひめじ'],
  ['奈良', 'なら'], ['和歌山', 'わかやま'], ['高松', 'たかまつ'], ['松山', 'まつやま'], ['高知', 'こうち'],
  ['徳島', 'とくしま'], ['大分', 'おおいた'], ['宮崎', 'みやざき'], ['長崎', 'ながさき'], ['佐賀', 'さが'],
  ['山口', 'やまぐち'], ['鳥取', 'とっとり'], ['松江', 'まつえ'], ['福井', 'ふくい'], ['甲府', 'こうふ'],
  ['宇都宮', 'うつのみや'], ['前橋', 'まえばし'], ['水戸', 'みと'], ['盛岡', 'もりおか'], ['秋田', 'あきた'],
];
const SUFFIXES: [string, string][] = [
  ['商事', 'しょうじ'], ['工業', 'こうぎょう'], ['産業', 'さんぎょう'], ['物産', 'ぶっさん'], ['製作所', 'せいさくしょ'],
  ['電機', 'でんき'], ['精機', 'せいき'], ['金属', 'きんぞく'], ['化学', 'かがく'], ['運輸', 'うんゆ'],
  ['建設', 'けんせつ'], ['機械', 'きかい'], ['鋼材', 'こうざい'], ['興業', 'こうぎょう'], ['通商', 'つうしょう'],
  ['技研', 'ぎけん'], ['電子', 'でんし'], ['資材', 'しざい'], ['設備', 'せつび'], ['部品', 'ぶひん'],
  ['樹脂', 'じゅし'], ['塗料', 'とりょう'], ['工機', 'こうき'], ['製鋼', 'せいこう'], ['計器', 'けいき'],
  ['交易', 'こうえき'], ['包装', 'ほうそう'], ['印刷', 'いんさつ'], ['食品', 'しょくひん'], ['繊維', 'せんい'],
  ['硝子', 'がらす'], ['木材', 'もくざい'], ['石油', 'せきゆ'], ['製紙', 'せいし'], ['窯業', 'ようぎょう'],
  ['精工', 'せいこう'], ['光学', 'こうがく'], ['鉄工', 'てっこう'], ['ゴム', 'ごむ'], ['総業', 'そうぎょう'],
];

export type Customer = { code: string; name: string; kana: string };

export const CUSTOMERS: Customer[] = [];
{
  let n = 0;
  for (const [s, sk] of SUFFIXES) {
    for (const [p, pk] of PLACES) {
      n += 1;
      const code = `C-${String(n).padStart(4, '0')}`;
      // 株式会社の付き方を混ぜる(前株 / 後株 / 有限会社)
      const kind = n % 3;
      const name = kind === 0 ? `株式会社${p}${s}` : kind === 1 ? `${p}${s}株式会社` : `有限会社${p}${s}`;
      const kana = kind === 0 ? `かぶしきがいしゃ${pk}${sk}` : kind === 1 ? `${pk}${sk}かぶしきがいしゃ` : `ゆうげんがいしゃ${pk}${sk}`;
      CUSTOMERS.push({ code, name, kana });
    }
  }
}

export const CUSTOMER_OPTIONS: GridSelectEditorOption[] = CUSTOMERS.map((c) => ({
  value: c.code,
  label: c.name,
  description: c.code,
  searchText: c.kana,
}));
const customerNameByCode = new Map(CUSTOMERS.map((c) => [c.code, c.name]));
export const customerName = (code: unknown): string =>
  code == null || code === '' ? '' : customerNameByCode.get(String(code)) ?? String(code);

// ---- 品目 5,000 ----
export type Product = { code: string; name: string; unit: string; price: number };

type Family = { prefix: string; name: string; unit: string; base: number; sizes: string[]; lengths: number[] };
const FAMILIES: Family[] = [
  { prefix: 'BLT', name: '六角ボルト', unit: '本', base: 8, sizes: ['M3', 'M4', 'M5', 'M6', 'M8', 'M10', 'M12', 'M16', 'M20'], lengths: [6, 8, 10, 12, 16, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 100] },
  { prefix: 'CAP', name: '六角穴付きボルト', unit: '本', base: 12, sizes: ['M3', 'M4', 'M5', 'M6', 'M8', 'M10', 'M12', 'M16'], lengths: [6, 8, 10, 12, 16, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80] },
  { prefix: 'SCR', name: 'なべ小ねじ', unit: '本', base: 3, sizes: ['M2', 'M2.5', 'M3', 'M4', 'M5', 'M6'], lengths: [3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 35, 40] },
  { prefix: 'NUT', name: '六角ナット', unit: '個', base: 4, sizes: ['M3', 'M4', 'M5', 'M6', 'M8', 'M10', 'M12', 'M16', 'M20', 'M24'], lengths: [0] },
  { prefix: 'WSH', name: '平座金', unit: '個', base: 2, sizes: ['M3', 'M4', 'M5', 'M6', 'M8', 'M10', 'M12', 'M16', 'M20', 'M24'], lengths: [0] },
  { prefix: 'PIN', name: '平行ピン', unit: '本', base: 15, sizes: ['φ2', 'φ3', 'φ4', 'φ5', 'φ6', 'φ8', 'φ10'], lengths: [6, 8, 10, 12, 16, 20, 25, 30, 40] },
  { prefix: 'BRG', name: '深溝玉軸受', unit: '個', base: 380, sizes: ['6000', '6001', '6002', '6003', '6004', '6200', '6201', '6202', '6203', '6204', '6300', '6301'], lengths: [0] },
  { prefix: 'ORG', name: 'Oリング', unit: '個', base: 25, sizes: ['P3', 'P5', 'P7', 'P10', 'P12', 'P14', 'P16', 'P18', 'P20', 'P22', 'P25', 'P30', 'G25', 'G30', 'G35', 'G40'], lengths: [0] },
  { prefix: 'SPR', name: '圧縮ばね', unit: '個', base: 45, sizes: ['φ3', 'φ4', 'φ5', 'φ6', 'φ8', 'φ10', 'φ12'], lengths: [10, 15, 20, 25, 30, 40, 50] },
  { prefix: 'CBL', name: 'ケーブル', unit: 'm', base: 120, sizes: ['0.3sq', '0.5sq', '0.75sq', '1.25sq', '2sq'], lengths: [2, 3, 4, 6, 8, 10, 12] },
];
const MATERIALS: [string, string, number][] = [
  ['S', '鉄', 1], ['SUS', 'ステンレス', 2.2], ['BS', '黄銅', 2.8], ['AL', 'アルミ', 1.6], ['Z', '鉄 三価クロメート', 1.2], ['N', 'ニッケルめっき', 1.5],
  ['UC', 'ユニクロめっき', 1.1], ['TI', 'チタン', 6], ['PL', '樹脂', 0.8], ['BK', '黒染め', 1.3],
];

export const PRODUCTS: Product[] = [];
{
  outer: for (const [mCode, mName, mul] of MATERIALS) {
    for (const f of FAMILIES) {
      for (const size of f.sizes) {
        for (const len of f.lengths) {
          const code = `${f.prefix}-${mCode}-${size.replace('φ', 'D')}${len ? `-${len}` : ''}`;
          const name = `${f.name} ${size}${len ? `×${len}` : ''} ${mName}`;
          const price = Math.round(f.base * mul * (1 + len / 40) * 10) / 10;
          PRODUCTS.push({ code, name, unit: f.unit, price: price < 1 ? 1 : Math.round(price) });
          if (PRODUCTS.length >= 5000) break outer;
        }
      }
    }
  }
}

export const PRODUCT_OPTIONS: GridSelectEditorOption[] = PRODUCTS.map((p) => ({
  value: p.code,
  label: p.code,
  description: p.name,
  data: p,
}));

// ---- 担当 30 人 ----
const STAFF_SRC: [string, string, string][] = [
  ['佐藤 健一', 'さとう けんいち', '営業1課'], ['鈴木 美咲', 'すずき みさき', '営業1課'], ['高橋 翔太', 'たかはし しょうた', '営業1課'],
  ['田中 由紀', 'たなか ゆき', '営業1課'], ['伊藤 大輔', 'いとう だいすけ', '営業1課'], ['渡辺 彩', 'わたなべ あや', '営業1課'],
  ['山本 誠', 'やまもと まこと', '営業2課'], ['中村 恵', 'なかむら めぐみ', '営業2課'], ['小林 拓也', 'こばやし たくや', '営業2課'],
  ['加藤 真由美', 'かとう まゆみ', '営業2課'], ['吉田 浩二', 'よしだ こうじ', '営業2課'], ['山田 花子', 'やまだ はなこ', '営業2課'],
  ['佐々木 亮', 'ささき りょう', '営業3課'], ['山口 直子', 'やまぐち なおこ', '営業3課'], ['松本 剛', 'まつもと つよし', '営業3課'],
  ['井上 智子', 'いのうえ ともこ', '営業3課'], ['木村 一郎', 'きむら いちろう', '営業3課'], ['林 さくら', 'はやし さくら', '営業3課'],
  ['斎藤 修', 'さいとう おさむ', '業務課'], ['清水 優子', 'しみず ゆうこ', '業務課'], ['山崎 隆', 'やまざき たかし', '業務課'],
  ['森 由美', 'もり ゆみ', '業務課'], ['池田 勇気', 'いけだ ゆうき', '業務課'], ['橋本 明美', 'はしもと あけみ', '業務課'],
  ['阿部 健太', 'あべ けんた', '東京支店'], ['石川 舞', 'いしかわ まい', '東京支店'], ['山下 純', 'やました じゅん', '東京支店'],
  ['中島 美穂', 'なかじま みほ', '大阪支店'], ['石井 学', 'いしい まなぶ', '大阪支店'], ['小川 結衣', 'おがわ ゆい', '大阪支店'],
];
export const STAFF_OPTIONS: GridSelectEditorOption[] = STAFF_SRC.map(([name, kana, dept]) => ({
  value: name,
  label: name,
  description: dept,
  searchText: kana,
}));

// ---- 納品先(Modal の中の小さな表) ----
export type DeliveryRow = { id: number; customer: string | null; place: string; memo: string };
let nextDeliveryId = 1;
export const createDeliveryRow = (): DeliveryRow => ({ id: nextDeliveryId++, customer: null, place: '', memo: '' });
