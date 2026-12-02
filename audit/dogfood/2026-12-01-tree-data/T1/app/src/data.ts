// 部署の予算データ(会社 → 本部 → 部 → 課 → チームの 5 段)。
// サーバーの部署テーブルを想定して、親の ID(parentId)を持つ平らな配列。

export type DeptStatus = '計画中' | '承認待ち' | '承認済み' | '凍結';

export type Dept = {
  id: string;
  parentId: string | null;
  name: string;
  manager: string;
  /** 人数(末端の部署だけが持つ。親は null) */
  headcount: number | null;
  /** 予算(円) */
  budget: number | null;
  /** 実績(円) */
  actual: number | null;
  status: DeptStatus;
  memo: string;
};

// 決まった並びの乱数(毎回同じデータにする)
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

const SURNAMES = ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村', '小林', '加藤', '吉田', '山田', '佐々木', '山口', '松本', '井上', '木村', '林', '清水', '斎藤'];
const GIVEN = ['翔太', '美咲', '大輔', '陽子', '健一', '彩', '拓海', '真由美', '誠', '由紀', '直樹', '恵', '亮', '里奈', '浩二', '千尋'];

const HQ = [
  { code: 'sales', name: '営業本部', depts: ['第一営業部', '第二営業部', '法人営業部', '海外営業部', '営業企画部', 'カスタマーサクセス部'] },
  { code: 'dev', name: '開発本部', depts: ['プラットフォーム開発部', 'アプリ開発部', '品質保証部', 'インフラ部', 'データ基盤部', '研究開発部'] },
  { code: 'admin', name: '管理本部', depts: ['総務部', '人事部', '経理部', '法務部', '情報システム部', '経営企画部'] },
  { code: 'mfg', name: '製造本部', depts: ['東京工場', '大阪工場', '生産管理部', '購買部', '物流部', '安全衛生部'] },
  { code: 'mkt', name: 'マーケティング本部', depts: ['広報部', 'ブランド戦略部', 'デジタルマーケ部', '市場調査部', 'イベント部', 'パートナー部'] },
];
const SECTIONS = ['第一課', '第二課', '第三課', '企画課', '推進課', '管理課'];
const TEAMS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'];
const STATUSES: DeptStatus[] = ['計画中', '承認待ち', '承認済み', '凍結'];

export function generateDepts(): Dept[] {
  const rnd = mulberry32(20261201);
  const person = () => `${SURNAMES[Math.floor(rnd() * SURNAMES.length)]} ${GIVEN[Math.floor(rnd() * GIVEN.length)]}`;
  const status = (): DeptStatus => STATUSES[Math.floor(rnd() * 10) < 6 ? 2 : Math.floor(rnd() * 4)]!;
  const levels: Dept[][] = [[], [], [], [], []];
  const parent = (id: string, parentId: string | null, name: string, level: number) => {
    levels[level]!.push({ id, parentId, name, manager: person(), headcount: null, budget: null, actual: null, status: status(), memo: '' });
  };
  const leaf = (id: string, parentId: string, name: string, level: number) => {
    const headcount = 3 + Math.floor(rnd() * 10);
    const budget = headcount * (6_000_000 + Math.floor(rnd() * 40) * 100_000);
    const actual = Math.round((budget * (0.4 + rnd() * 0.7)) / 1000) * 1000;
    levels[level]!.push({ id, parentId, name, manager: person(), headcount, budget, actual, status: status(), memo: rnd() < 0.05 ? '増員の申請中' : '' });
  };

  parent('corp', null, '株式会社みらい商事', 0);
  for (const hq of HQ) {
    const hqId = hq.code;
    parent(hqId, 'corp', hq.name, 1);
    hq.depts.forEach((deptName, di) => {
      const deptId = `${hqId}-d${di + 1}`;
      parent(deptId, hqId, deptName, 2);
      SECTIONS.forEach((sectionName, si) => {
        const sectionId = `${deptId}-s${si + 1}`;
        // ごく一部の課はチームを持たない(課が末端)
        const teamCount = rnd() < 0.04 ? 0 : 8 + Math.floor(rnd() * 5);
        if (teamCount === 0) {
          leaf(sectionId, deptId, sectionName, 3);
          return;
        }
        parent(sectionId, deptId, sectionName, 3);
        for (let ti = 0; ti < teamCount; ti += 1) {
          leaf(`${sectionId}-t${ti + 1}`, sectionId, `${TEAMS[ti]}チーム`, 4);
        }
      });
    });
  }
  // サーバーは階層の浅い順に返す(ORDER BY level)
  return levels.flat();
}
