// 社内の用語集のデータ(生成)
export type Category = 'hr' | 'it' | 'acct' | 'sales' | 'legal' | 'general';
export type Status = '公開' | '下書き' | '廃止';

export type Term = {
  id: string;
  term: string;
  reading: string;
  category: Category;
  description: string;
  english: string;
  status: Status;
  updatedAt: string; // YYYY-MM-DD
};

export const CATEGORIES: { value: Category; label: string }[] = [
  { value: 'hr', label: '人事' },
  { value: 'it', label: '情報システム' },
  { value: 'acct', label: '経理' },
  { value: 'sales', label: '営業' },
  { value: 'legal', label: '法務' },
  { value: 'general', label: '総務' },
];
export const categoryLabel = new Map(CATEGORIES.map((c) => [c.value, c.label]));

const PREFIXES: { term: string; reading: string; en: string; category: Category }[] = [
  { term: '経費', reading: 'けいひ', en: 'Expense', category: 'acct' },
  { term: '勤怠', reading: 'きんたい', en: 'Attendance', category: 'hr' },
  { term: '稟議', reading: 'りんぎ', en: 'Approval request', category: 'general' },
  { term: '契約', reading: 'けいやく', en: 'Contract', category: 'legal' },
  { term: '顧客', reading: 'こきゃく', en: 'Customer', category: 'sales' },
  { term: '請求', reading: 'せいきゅう', en: 'Invoice', category: 'acct' },
  { term: '社員', reading: 'しゃいん', en: 'Employee', category: 'hr' },
  { term: '端末', reading: 'たんまつ', en: 'Device', category: 'it' },
  { term: '会議室', reading: 'かいぎしつ', en: 'Meeting room', category: 'general' },
  { term: '見積', reading: 'みつもり', en: 'Quotation', category: 'sales' },
  { term: '仕訳', reading: 'しわけ', en: 'Journal entry', category: 'acct' },
  { term: '権限', reading: 'けんげん', en: 'Permission', category: 'it' },
  { term: '研修', reading: 'けんしゅう', en: 'Training', category: 'hr' },
  { term: '備品', reading: 'びひん', en: 'Equipment', category: 'general' },
  { term: '商談', reading: 'しょうだん', en: 'Deal', category: 'sales' },
  { term: '秘密保持', reading: 'ひみつほじ', en: 'Non-disclosure', category: 'legal' },
  { term: 'アカウント', reading: 'あかうんと', en: 'Account', category: 'it' },
  { term: '給与', reading: 'きゅうよ', en: 'Payroll', category: 'hr' },
  { term: '固定資産', reading: 'こていしさん', en: 'Fixed asset', category: 'acct' },
  { term: '取引先', reading: 'とりひきさき', en: 'Business partner', category: 'sales' },
];

const SUFFIXES: { term: string; reading: string; en: string }[] = [
  { term: '申請', reading: 'しんせい', en: 'application' },
  { term: '承認', reading: 'しょうにん', en: 'approval' },
  { term: '管理', reading: 'かんり', en: 'management' },
  { term: '一覧', reading: 'いちらん', en: 'list' },
  { term: '規程', reading: 'きてい', en: 'rules' },
  { term: '台帳', reading: 'だいちょう', en: 'ledger' },
  { term: '番号', reading: 'ばんごう', en: 'number' },
  { term: '区分', reading: 'くぶん', en: 'category' },
  { term: '締め', reading: 'しめ', en: 'closing' },
  { term: '差戻し', reading: 'さしもどし', en: 'return' },
  { term: '取消', reading: 'とりけし', en: 'cancellation' },
  { term: '履歴', reading: 'りれき', en: 'history' },
  { term: '担当者', reading: 'たんとうしゃ', en: 'owner' },
  { term: '期限', reading: 'きげん', en: 'deadline' },
  { term: '様式', reading: 'ようしき', en: 'form' },
  { term: '集計', reading: 'しゅうけい', en: 'summary' },
  { term: '照会', reading: 'しょうかい', en: 'inquiry' },
  { term: '登録', reading: 'とうろく', en: 'registration' },
  { term: '変更', reading: 'へんこう', en: 'change' },
  { term: '通知', reading: 'つうち', en: 'notification' },
  { term: '基準', reading: 'きじゅん', en: 'criteria' },
  { term: '上限', reading: 'じょうげん', en: 'limit' },
  { term: '控え', reading: 'ひかえ', en: 'copy' },
  { term: '窓口', reading: 'まどぐち', en: 'contact point' },
  { term: '手順', reading: 'てじゅん', en: 'procedure' },
  { term: '監査', reading: 'かんさ', en: 'audit' },
  { term: '保管', reading: 'ほかん', en: 'retention' },
  { term: '確認', reading: 'かくにん', en: 'confirmation' },
  { term: '移管', reading: 'いかん', en: 'transfer' },
  { term: '棚卸', reading: 'たなおろし', en: 'inventory' },
  { term: '精算', reading: 'せいさん', en: 'settlement' },
  { term: '起票', reading: 'きひょう', en: 'drafting' },
  { term: '回覧', reading: 'かいらん', en: 'circulation' },
  { term: '決裁', reading: 'けっさい', en: 'decision' },
  { term: '依頼', reading: 'いらい', en: 'request' },
  { term: '報告', reading: 'ほうこく', en: 'report' },
  { term: '設定', reading: 'せってい', en: 'settings' },
  { term: '一時停止', reading: 'いちじていし', en: 'suspension' },
  { term: '再発行', reading: 'さいはっこう', en: 'reissue' },
  { term: '例外', reading: 'れいがい', en: 'exception' },
];

// 説明の文(表記ゆれを混ぜる: 問合せ / 問い合わせ、サーバ / サーバー、(株) / 株式会社、旧システム名「楽々ワークス」)
const DESC_TEMPLATES = [
  (t: string) => `${t}の手続き。問合せは総務部の窓口へ。`,
  (t: string) => `${t}に関する社内の決まり。詳細は楽々ワークスの掲示板を参照。`,
  (t: string) => `${t}を行うときの画面。サーバの保守中は使えません。`,
  (t: string) => `${t}の担当は(株)山田商事との契約に基づく。`,
  (t: string) => `${t}の結果をユーザに通知する。問い合わせは情報システム部へ。`,
  (t: string) => `${t}は月末に締める。楽々ワークスから出力する。`,
  (t: string) => `${t}の様式は共有フォルダにある。不明点は問合せ窓口へ。`,
];

const STATUSES: Status[] = ['公開', '公開', '公開', '下書き', '廃止'];

function pad(n: number, w: number) {
  return String(n).padStart(w, '0');
}

export function createTerms(): Term[] {
  const rows: Term[] = [];
  let n = 0;
  for (let s = 0; s < SUFFIXES.length; s++) {
    for (let p = 0; p < PREFIXES.length; p++) {
      const pre = PREFIXES[p]!;
      const suf = SUFFIXES[s]!;
      n += 1;
      const term = pre.term + suf.term;
      const month = ((n * 7) % 12) + 1;
      const day = ((n * 13) % 28) + 1;
      const year = n % 3 === 0 ? 2025 : 2026;
      rows.push({
        id: `G-${pad(n, 4)}`,
        term,
        reading: pre.reading + suf.reading,
        category: pre.category,
        description: DESC_TEMPLATES[n % DESC_TEMPLATES.length]!(term),
        english: `${pre.en} ${suf.en}`,
        status: STATUSES[n % STATUSES.length]!,
        updatedAt: `${year}-${pad(month, 2)}-${pad(day, 2)}`,
      });
    }
  }
  return rows; // 800 行
}
