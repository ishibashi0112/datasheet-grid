// 部門の予算(単位: 千円)を作る。決まった並びにするため簡単な乱数を使う。

export type BudgetStatus = '下書き' | '確認中' | '要承認' | '承認済' | '差戻し';

export type BudgetRow = {
  code: string; // 科目コード(行のキー)
  dept: string;
  account: string;
  q1: number | null;
  q2: number | null;
  q3: number | null;
  q4: number | null;
  status: BudgetStatus;
  memo: string;
};

export const DEPTS = [
  ['S10', '営業部'],
  ['D20', '開発部'],
  ['H30', '人事部'],
  ['G40', '総務部'],
  ['F50', '経理部'],
  ['M60', '製造部'],
  ['Q70', '品質保証部'],
  ['K80', 'マーケティング部'],
  ['I90', '情報システム部'],
  ['L95', '法務部'],
] as const;

const ACCOUNTS = [
  '給与手当', '賞与', '法定福利費', '福利厚生費', '旅費交通費', '通信費', '消耗品費', '事務用品費',
  '広告宣伝費', '販売促進費', '交際費', '会議費', '研修費', '採用教育費', '外注費', '業務委託費',
  '地代家賃', '水道光熱費', '修繕費', '減価償却費', '保険料', '租税公課', '支払手数料', '諸会費',
  '新聞図書費', 'リース料', 'ソフトウェア利用料', 'クラウド利用料', '車両費', '燃料費', '運賃',
  '荷造包装費', '倉庫料', '研究開発費', '試験研究費', '特許関連費', '顧問料', '寄付金', '雑費',
  '備品費', '清掃費', '警備費', 'セミナー参加費', '健康診断費', '慶弔費', '社内行事費', '通勤費',
  '出張日当', '宿泊費', '海外渡航費', '翻訳費', '印刷製本費', '展示会出展費', 'サンプル費',
  '品質検査費', '廃棄物処理費', '安全衛生費', '工具器具費', 'ライセンス費', '予備費',
];

export const STATUSES: BudgetStatus[] = ['下書き', '確認中', '要承認', '承認済', '差戻し'];

const MEMOS = ['', '', '', '前年比 +5%', '新規採用 2 名分', '展示会 1 回追加', '値上げの見込み', '要確認', '契約更新', '据え置き', '本部の指示で削減'];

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

export function createBudgetRows(): BudgetRow[] {
  const rand = mulberry32(20261204);
  const rows: BudgetRow[] = [];
  for (const [deptCode, dept] of DEPTS) {
    ACCOUNTS.forEach((account, i) => {
      const base = Math.round(100 + rand() * 9000);
      const q = () => Math.round(base * (0.8 + rand() * 0.4));
      const r = rand();
      const status: BudgetStatus = r < 0.45 ? '下書き' : r < 0.65 ? '確認中' : r < 0.72 ? '要承認' : r < 0.95 ? '承認済' : '差戻し';
      rows.push({
        code: `${deptCode}-${String(5100 + i * 10)}`,
        dept,
        account,
        q1: q(),
        q2: q(),
        q3: q(),
        q4: rand() < 0.03 ? null : q(),
        status,
        memo: MEMOS[Math.floor(rand() * MEMOS.length)] ?? '',
      });
    });
  }
  return rows;
}
