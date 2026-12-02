import type { GridSelectEditorOption } from '@ishibashi0112/spreadsheet-grid';

export type OrderStatus = '受付' | '手配中' | '出荷済み' | 'キャンセル';

export type Order = {
  /** 画面とサーバーの間で行を対応づけるキー(受注番号とは別。受注番号はサーバーが採番し直すことがある) */
  id: string;
  orderNo: string;
  customer: string | null;
  staff: string;
  productCode: string;
  productName: string;
  qty: number | null;
  unitPrice: number | null;
  dueDate: string | null;
  status: OrderStatus;
  note: string;
};

const STAFF = ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村'];

const CUSTOMER_NAMES: [string, string][] = [
  ['東京商事', 'とうきょうしょうじ'],
  ['大阪工業', 'おおさかこうぎょう'],
  ['名古屋精機', 'なごやせいき'],
  ['札幌物産', 'さっぽろぶっさん'],
  ['福岡電機', 'ふくおかでんき'],
  ['横浜運輸', 'よこはまうんゆ'],
  ['神戸製作所', 'こうべせいさくしょ'],
  ['京都織物', 'きょうとおりもの'],
  ['仙台食品', 'せんだいしょくひん'],
  ['広島化成', 'ひろしまかせい'],
  ['大阪商事', 'おおさかしょうじ'],
  ['千葉建材', 'ちばけんざい'],
  ['埼玉金属', 'さいたまきんぞく'],
  ['静岡茶園', 'しずおかちゃえん'],
  ['新潟米穀', 'にいがたべいこく'],
  ['金沢漆器', 'かなざわしっき'],
  ['岡山繊維', 'おかやませんい'],
  ['熊本農機', 'くまもとのうき'],
  ['那覇海運', 'なはかいうん'],
  ['長野精密', 'ながのせいみつ'],
  ['岐阜刃物', 'ぎふはもの'],
  ['三重化学', 'みえかがく'],
  ['奈良木工', 'ならもっこう'],
  ['和歌山果樹', 'わかやまかじゅ'],
  ['松山造船', 'まつやまぞうせん'],
  ['高知海産', 'こうちかいさん'],
  ['鹿児島焼酎', 'かごしましょうちゅう'],
  ['宮崎畜産', 'みやざきちくさん'],
  ['大分温泉開発', 'おおいたおんせんかいはつ'],
  ['佐賀陶磁', 'さがとうじ'],
  ['長崎貿易', 'ながさきぼうえき'],
  ['山口セメント', 'やまぐちせめんと'],
  ['鳥取砂丘観光', 'とっとりさきゅうかんこう'],
  ['島根鉄工', 'しまねてっこう'],
  ['徳島藍染', 'とくしまあいぞめ'],
  ['香川製麺', 'かがわせいめん'],
  ['愛媛柑橘', 'えひめかんきつ'],
  ['青森林檎', 'あおもりりんご'],
  ['秋田杉材', 'あきたすぎざい'],
  ['山形紅花', 'やまがたべにばな'],
];

export const customers: GridSelectEditorOption[] = CUSTOMER_NAMES.map(([label, kana], i) => {
  const code = `C-${String(i + 1).padStart(3, '0')}`;
  return { value: code, label, description: code, searchText: kana, data: { staff: STAFF[i % STAFF.length] } };
});

const customerByCode = new Map(customers.map((c) => [c.value, c]));
export const customerName = (code: unknown) => (typeof code === 'string' ? (customerByCode.get(code)?.label ?? code) : '');
export const staffOf = (code: string) => (customerByCode.get(code)?.data as { staff: string } | undefined)?.staff ?? '';

export const statusOptions: GridSelectEditorOption[] = (['受付', '手配中', '出荷済み', 'キャンセル'] as const).map((s) => ({
  value: s,
  label: s,
}));

const PRODUCTS: [string, string, number][] = [
  ['BLT-M6', '六角ボルト M6', 12],
  ['BLT-M8', '六角ボルト M8', 18],
  ['NUT-M6', '六角ナット M6', 6],
  ['NUT-M8', '六角ナット M8', 8],
  ['WSH-06', '平座金 6mm', 3],
  ['SCR-04', '十字穴付きなべ小ねじ M4', 5],
  ['PIP-20', '鋼管 20A 1m', 1450],
  ['VLV-15', 'ボール弁 15A', 2380],
  ['CBL-2S', 'VVF ケーブル 2心 100m', 9800],
  ['TAP-19', 'ビニールテープ 19mm', 120],
  ['GLV-L', '作業用手袋 L', 280],
  ['HLM-01', '保護帽 白', 2600],
];

// 決まった並びの擬似乱数(画面を開くたびに同じデータ)
const rng = (() => {
  let s = 20261202;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
})();
const pick = <V,>(xs: readonly V[]) => xs[Math.floor(rng() * xs.length)] as V;

export const ORDER_NO_PREFIX = 'SO-';
export const formatOrderNo = (n: number) => `${ORDER_NO_PREFIX}${String(n).padStart(5, '0')}`;

export const makeInitialOrders = (count: number): Order[] => {
  const out: Order[] = [];
  for (let i = 1; i <= count; i += 1) {
    const cust = pick(customers);
    const [code, name, price] = pick(PRODUCTS);
    const month = 12 + Math.floor(rng() * 3);
    const y = month > 12 ? 2027 : 2026;
    const m = month > 12 ? month - 12 : month;
    const d = 1 + Math.floor(rng() * 28);
    out.push({
      id: `o-${i}`,
      orderNo: formatOrderNo(i),
      customer: cust.value,
      staff: staffOf(cust.value),
      productCode: code,
      productName: name,
      qty: 1 + Math.floor(rng() * 200),
      unitPrice: price,
      dueDate: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      status: pick(['受付', '手配中', '出荷済み', '受付', '手配中'] as const),
      note: rng() < 0.15 ? pick(['午前着指定', '分納可', '至急', '検品書類同梱']) : '',
    });
  }
  return out;
};
