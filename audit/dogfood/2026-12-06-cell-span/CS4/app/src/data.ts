import type { GridSelectEditorOption } from '@ishibashi0112/spreadsheet-grid';

export type LineKind = 'line' | 'subtotal';

/** 請求書の明細の 1 行(小計の行も同じ配列に入れる) */
export type InvoiceLine = {
  id: string;
  kind: LineKind;
  invoiceNo: string;
  customer: string; // 取引先コード
  itemCode: string | null; // 品目コード(小計の行は null)
  qty: number | null;
  unit: string;
  unitPrice: number | null;
};

export type Product = { code: string; name: string; unit: string; price: number; kana: string };
export type Customer = { code: string; name: string; kana: string };

export const products: Product[] = [
  { code: 'P-001', name: 'コピー用紙 A4', unit: '箱', price: 3200, kana: 'こぴーようし' },
  { code: 'P-002', name: 'コピー用紙 A3', unit: '箱', price: 5400, kana: 'こぴーようし' },
  { code: 'P-003', name: 'ボールペン 黒', unit: '本', price: 120, kana: 'ぼーるぺん くろ' },
  { code: 'P-004', name: 'ボールペン 赤', unit: '本', price: 120, kana: 'ぼーるぺん あか' },
  { code: 'P-005', name: 'ホッチキス', unit: '個', price: 980, kana: 'ほっちきす' },
  { code: 'P-006', name: 'ホッチキス針 No.10', unit: '箱', price: 150, kana: 'ほっちきすばり' },
  { code: 'P-007', name: 'クリアファイル 10枚', unit: '袋', price: 450, kana: 'くりあふぁいる' },
  { code: 'P-008', name: 'トナー カートリッジ', unit: '本', price: 18500, kana: 'となー' },
  { code: 'P-009', name: 'ノートパソコン保守', unit: '式', price: 45000, kana: 'のーとぱそこんほしゅ' },
  { code: 'P-010', name: 'ネットワーク設定作業', unit: '時間', price: 8000, kana: 'ねっとわーくせっていさぎょう' },
  { code: 'P-011', name: '出張費', unit: '回', price: 12000, kana: 'しゅっちょうひ' },
  { code: 'P-012', name: 'ケーブル LAN 3m', unit: '本', price: 680, kana: 'けーぶる' },
  { code: 'P-013', name: 'モニター 24型', unit: '台', price: 23800, kana: 'もにたー' },
  { code: 'P-014', name: 'キーボード', unit: '台', price: 3980, kana: 'きーぼーど' },
  { code: 'P-015', name: 'マウス', unit: '個', price: 1980, kana: 'まうす' },
  { code: 'P-016', name: '付箋 75mm', unit: '冊', price: 210, kana: 'ふせん' },
  { code: 'P-017', name: '電池 単3 10本', unit: 'パック', price: 760, kana: 'でんち' },
  { code: 'P-018', name: '月額サポート', unit: '月', price: 30000, kana: 'げつがくさぽーと' },
  { code: 'P-019', name: 'ラベルシール', unit: '箱', price: 1580, kana: 'らべるしーる' },
  { code: 'P-020', name: '封筒 長形3号', unit: '箱', price: 1200, kana: 'ふうとう' },
];

export const customers: Customer[] = [
  { code: 'C-01', name: '株式会社 青葉商事', kana: 'あおばしょうじ' },
  { code: 'C-02', name: '有限会社 北斗工業', kana: 'ほくとこうぎょう' },
  { code: 'C-03', name: '株式会社 さくら物産', kana: 'さくらぶっさん' },
  { code: 'C-04', name: '東和システム株式会社', kana: 'とうわしすてむ' },
  { code: 'C-05', name: '株式会社 みなと設計', kana: 'みなとせっけい' },
  { code: 'C-06', name: '合同会社 若草デザイン', kana: 'わかくさでざいん' },
  { code: 'C-07', name: '大和運輸株式会社', kana: 'やまとうんゆ' },
  { code: 'C-08', name: '株式会社 富士見製作所', kana: 'ふじみせいさくしょ' },
];

export const productByCode = new Map(products.map((p) => [p.code, p]));
export const customerByCode = new Map(customers.map((c) => [c.code, c]));

// 候補は列定義の外で 1 回だけ作る(ガイドどおり)
export const productOptions: GridSelectEditorOption[] = products.map((p) => ({
  value: p.code,
  label: p.name,
  description: `${p.code} / ${p.price.toLocaleString('ja-JP')}円/${p.unit}`,
  searchText: p.kana,
  data: p,
}));
export const customerOptions: GridSelectEditorOption[] = customers.map((c) => ({
  value: c.code,
  label: c.name,
  description: c.code,
  searchText: c.kana,
}));

/** 決まった種で作る(毎回同じデータにして確かめやすくする) */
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

export function generateInvoices(count = 30): InvoiceLine[] {
  const rand = mulberry32(20261206);
  const rows: InvoiceLine[] = [];
  let lastCustomer = '';
  for (let i = 0; i < count; i++) {
    const invoiceNo = `INV-2026-${String(i + 1).padStart(4, '0')}`;
    // 同じ取引先の請求が続くことがある(3 枚に 1 枚くらい)
    const customer = i > 0 && rand() < 0.3 ? lastCustomer : customers[Math.floor(rand() * customers.length)]!.code;
    lastCustomer = customer;
    const lineCount = 2 + Math.floor(rand() * 6); // 2〜7 行
    for (let j = 0; j < lineCount; j++) {
      // 同じ品目が続く行もある(結合を試すため)
      const product = j > 0 && rand() < 0.2 ? productByCode.get(rows[rows.length - 1]!.itemCode!)! : products[Math.floor(rand() * products.length)]!;
      rows.push({
        id: `${invoiceNo}-${j + 1}`,
        kind: 'line',
        invoiceNo,
        customer,
        itemCode: product.code,
        qty: 1 + Math.floor(rand() * 20),
        unit: product.unit,
        unitPrice: product.price,
      });
    }
    rows.push({ id: `${invoiceNo}-S`, kind: 'subtotal', invoiceNo, customer, itemCode: null, qty: null, unit: '', unitPrice: null });
  }
  return rows;
}

export const lineAmount = (row: InvoiceLine) => (row.qty ?? 0) * (row.unitPrice ?? 0);

export const yen = (value: unknown) => (typeof value === 'number' ? `${value.toLocaleString('ja-JP')}円` : '');
