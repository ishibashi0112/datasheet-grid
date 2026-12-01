// サーバー側でだけ使うデータの生成(5,000 人の社員と部署)
import type { DepartmentOption, Employee, ManagerSearchItem } from './types';
import { OFFICES, TITLES } from './static';

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FAMILY: [string, string, string][] = [
  ['佐藤', 'さとう', 'Sato'], ['鈴木', 'すずき', 'Suzuki'], ['高橋', 'たかはし', 'Takahashi'], ['田中', 'たなか', 'Tanaka'],
  ['伊藤', 'いとう', 'Ito'], ['渡辺', 'わたなべ', 'Watanabe'], ['山本', 'やまもと', 'Yamamoto'], ['中村', 'なかむら', 'Nakamura'],
  ['小林', 'こばやし', 'Kobayashi'], ['加藤', 'かとう', 'Kato'], ['吉田', 'よしだ', 'Yoshida'], ['山田', 'やまだ', 'Yamada'],
  ['佐々木', 'ささき', 'Sasaki'], ['山口', 'やまぐち', 'Yamaguchi'], ['松本', 'まつもと', 'Matsumoto'], ['井上', 'いのうえ', 'Inoue'],
  ['木村', 'きむら', 'Kimura'], ['林', 'はやし', 'Hayashi'], ['斎藤', 'さいとう', 'Saito'], ['清水', 'しみず', 'Shimizu'],
  ['山崎', 'やまざき', 'Yamazaki'], ['森', 'もり', 'Mori'], ['池田', 'いけだ', 'Ikeda'], ['橋本', 'はしもと', 'Hashimoto'],
  ['阿部', 'あべ', 'Abe'], ['石川', 'いしかわ', 'Ishikawa'], ['山下', 'やました', 'Yamashita'], ['中島', 'なかじま', 'Nakajima'],
  ['石井', 'いしい', 'Ishii'], ['小川', 'おがわ', 'Ogawa'], ['前田', 'まえだ', 'Maeda'], ['岡田', 'おかだ', 'Okada'],
  ['長谷川', 'はせがわ', 'Hasegawa'], ['藤田', 'ふじた', 'Fujita'], ['後藤', 'ごとう', 'Goto'], ['近藤', 'こんどう', 'Kondo'],
  ['石橋', 'いしばし', 'Ishibashi'], ['大野', 'おおの', 'Ono'], ['太田', 'おおた', 'Ota'], ['大塚', 'おおつか', 'Otsuka'],
];
const GIVEN: [string, string, string][] = [
  ['太郎', 'たろう', 'Taro'], ['花子', 'はなこ', 'Hanako'], ['翔太', 'しょうた', 'Shota'], ['美咲', 'みさき', 'Misaki'],
  ['大輔', 'だいすけ', 'Daisuke'], ['陽菜', 'ひな', 'Hina'], ['健一', 'けんいち', 'Kenichi'], ['由美', 'ゆみ', 'Yumi'],
  ['拓也', 'たくや', 'Takuya'], ['さくら', 'さくら', 'Sakura'], ['直樹', 'なおき', 'Naoki'], ['愛', 'あい', 'Ai'],
  ['蓮', 'れん', 'Ren'], ['結衣', 'ゆい', 'Yui'], ['悠真', 'ゆうま', 'Yuma'], ['葵', 'あおい', 'Aoi'],
  ['誠', 'まこと', 'Makoto'], ['真由美', 'まゆみ', 'Mayumi'], ['浩二', 'こうじ', 'Koji'], ['恵', 'めぐみ', 'Megumi'],
  ['隆', 'たかし', 'Takashi'], ['彩', 'あや', 'Aya'], ['亮', 'りょう', 'Ryo'], ['千尋', 'ちひろ', 'Chihiro'],
  ['優斗', 'ゆうと', 'Yuto'], ['七海', 'ななみ', 'Nanami'], ['和也', 'かずや', 'Kazuya'], ['舞', 'まい', 'Mai'],
];

// 部署: 英語名(label)+ 日本語名と読み(searchText)
const DIVISIONS: [string, string, string, string[]][] = [
  ['Sales', '営業', 'えいぎょう', ['East', 'West', 'Kansai', 'Kyushu', 'Hokkaido', 'Enterprise', 'Public Sector', 'Partner']],
  ['Engineering', '開発', 'かいはつ', ['Platform', 'Payments', 'Mobile', 'Web', 'Data', 'Infrastructure', 'Security', 'QA', 'SRE', 'Search']],
  ['Product', '企画', 'きかく', ['Core', 'Growth', 'Enterprise', 'Mobile']],
  ['Design', 'デザイン', 'でざいん', ['Product Design', 'Brand', 'Research']],
  ['Finance', '経理', 'けいり', ['Accounting', 'Treasury', 'Tax', 'FP&A']],
  ['Human Resources', '人事', 'じんじ', ['Recruiting', 'People Ops', 'Learning']],
  ['Legal', '法務', 'ほうむ', ['Corporate', 'Compliance', 'IP']],
  ['Customer Success', 'カスタマーサクセス', 'かすたまーさくせす', ['Onboarding', 'Support', 'Renewals', 'Tokyo Desk', 'Osaka Desk']],
  ['Marketing', 'マーケティング', 'まーけてぃんぐ', ['Digital', 'Events', 'PR', 'Content']],
  ['Operations', '業務', 'ぎょうむ', ['Logistics', 'Procurement', 'Facilities', 'IT Helpdesk']],
];

const TEAM_JA: Record<string, [string, string]> = {
  East: ['東日本', 'ひがしにほん'], West: ['西日本', 'にしにほん'], Kansai: ['関西', 'かんさい'], Kyushu: ['九州', 'きゅうしゅう'],
  Hokkaido: ['北海道', 'ほっかいどう'], Enterprise: ['大手法人', 'おおてほうじん'], 'Public Sector': ['官公庁', 'かんこうちょう'],
  Partner: ['パートナー', 'ぱーとなー'], Platform: ['基盤', 'きばん'], Payments: ['決済', 'けっさい'], Mobile: ['モバイル', 'もばいる'],
  Web: ['ウェブ', 'うぇぶ'], Data: ['データ', 'でーた'], Infrastructure: ['インフラ', 'いんふら'], Security: ['セキュリティ', 'せきゅりてぃ'],
  QA: ['品質保証', 'ひんしつほしょう'], SRE: ['信頼性', 'しんらいせい'], Search: ['検索', 'けんさく'], Core: ['コア', 'こあ'],
  Growth: ['グロース', 'ぐろーす'], 'Product Design': ['プロダクトデザイン', 'ぷろだくとでざいん'], Brand: ['ブランド', 'ぶらんど'],
  Research: ['リサーチ', 'りさーち'], Accounting: ['会計', 'かいけい'], Treasury: ['財務', 'ざいむ'], Tax: ['税務', 'ぜいむ'],
  'FP&A': ['予算管理', 'よさんかんり'], Recruiting: ['採用', 'さいよう'], 'People Ops': ['労務', 'ろうむ'], Learning: ['研修', 'けんしゅう'],
  Corporate: ['企業法務', 'きぎょうほうむ'], Compliance: ['コンプライアンス', 'こんぷらいあんす'], IP: ['知財', 'ちざい'],
  Onboarding: ['導入支援', 'どうにゅうしえん'], Support: ['サポート', 'さぽーと'], Renewals: ['契約更新', 'けいやくこうしん'],
  'Tokyo Desk': ['東京窓口', 'とうきょうまどぐち'], 'Osaka Desk': ['大阪窓口', 'おおさかまどぐち'], Digital: ['デジタル', 'でじたる'],
  Events: ['イベント', 'いべんと'], PR: ['広報', 'こうほう'], Content: ['コンテンツ', 'こんてんつ'], Logistics: ['物流', 'ぶつりゅう'],
  Procurement: ['購買', 'こうばい'], Facilities: ['総務', 'そうむ'], 'IT Helpdesk': ['情報システム', 'じょうほうしすてむ'],
};

let cachedDepartments: DepartmentOption[] | null = null;
export function getDepartments(): DepartmentOption[] {
  if (cachedDepartments) return cachedDepartments;
  const list: DepartmentOption[] = [];
  DIVISIONS.forEach(([div, divJa, divKana, teams], di) => {
    teams.forEach((team, ti) => {
      const code = `D${di + 1}${String(ti + 1).padStart(2, '0')}`;
      const [teamJa, teamKana] = TEAM_JA[team] ?? [team, team];
      list.push({
        value: code,
        label: `${div} / ${team}`,
        description: code,
        searchText: `${divJa}${teamJa} ${divKana}${teamKana}`,
      });
    });
  });
  cachedDepartments = list;
  return list;
}

let cachedEmployees: Employee[] | null = null;
export function getEmployees(): Employee[] {
  if (cachedEmployees) return cachedEmployees;
  const rand = mulberry32(20261201);
  const pick = <V,>(arr: V[]) => arr[Math.floor(rand() * arr.length)]!;
  const departments = getDepartments();
  const list: Employee[] = [];
  for (let i = 0; i < 5000; i += 1) {
    const [fam, famKana, famRo] = pick(FAMILY);
    const [giv, givKana, givRo] = pick(GIVEN);
    const id = `E${String(i + 1).padStart(5, '0')}`;
    const office = pick(OFFICES);
    const year = 2005 + Math.floor(rand() * 21);
    const month = 1 + Math.floor(rand() * 12);
    const day = 1 + Math.floor(rand() * 28);
    list.push({
      id,
      name: `${fam} ${giv}`,
      kana: `${famKana} ${givKana}`,
      romaji: `${givRo} ${famRo}`,
      email: `${givRo.toLowerCase()}.${famRo.toLowerCase()}${i + 1}@example.co.jp`,
      department: pick(departments).value,
      managerId: null,
      managerName: '',
      title: pick(TITLES),
      office: office.id,
      officeCode: office.code,
      timezone: office.timezone,
      hireDate: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      active: rand() > 0.06,
    });
  }
  // 上司: 先頭の 300 人の誰か(自分以外)
  for (let i = 0; i < list.length; i += 1) {
    if (i < 20) continue; // 役員は上司なし
    const m = list[Math.floor(rand() * Math.min(300, list.length))]!;
    if (m.id === list[i]!.id) continue;
    list[i]!.managerId = m.id;
    list[i]!.managerName = m.name;
  }
  cachedEmployees = list;
  return list;
}

export function searchManagers(query: string, limit = 50): ManagerSearchItem[] {
  const q = query.trim().toLowerCase();
  const all = getEmployees();
  const result: ManagerSearchItem[] = [];
  for (const e of all) {
    const hay = `${e.id} ${e.name} ${e.name.replace(' ', '')} ${e.kana} ${e.kana.replace(' ', '')} ${e.romaji}`.toLowerCase();
    if (q === '' || hay.includes(q)) {
      result.push({ id: e.id, name: e.name, kana: e.kana, romaji: e.romaji, title: e.title, department: e.department });
      if (result.length >= limit) break;
    }
  }
  return result;
}
