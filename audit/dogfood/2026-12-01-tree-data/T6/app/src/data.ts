// 組織図の擬似データ(5,000 人)。上司の ID(managerId)で親を決める。
// DB から社員番号順に取ってきた想定なので、行の並びは階層と関係ない(部下が上司より前にも来る)。

export type Employee = {
  id: string; // 社員 ID(rowKeyGetter)
  employeeNo: string; // 社員番号
  name: string; // 氏名
  title: string; // 役職
  managerId: string | null; // 上司の社員 ID
  department: string; // 部署
  joinedAt: string; // 入社日 YYYY-MM-DD
  salary: number | null; // 年収(万円)
};

export const TITLES = ['社長', '本部長', '部長', '課長', '係長', '主任', '一般'] as const;

const SURNAMES = [
  '佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村', '小林', '加藤',
  '吉田', '山田', '佐々木', '山口', '松本', '井上', '木村', '林', '斎藤', '清水',
  '山崎', '森', '池田', '橋本', '阿部', '石川', '山下', '中島', '石井', '小川',
  '前田', '岡田', '長谷川', '藤田', '後藤', '近藤', '村上', '遠藤', '青木', '坂本',
];
const GIVEN = [
  '翔太', '蓮', '大翔', '陽菜', '結衣', '美咲', '健太', '拓海', '花子', '太郎',
  '一郎', '真由美', '直樹', '恵', '剛', '彩', '浩二', '優子', '誠', '裕子',
  '智也', '舞', '達也', '香織', '和也', '由美', '亮', '愛', '修', '千尋',
];

const DIVISIONS = ['営業本部', '開発本部', '管理本部', '製造本部', '企画本部'];
const DEPT_SUFFIX = ['第一部', '第二部', '第三部', '第四部', '第五部'];
const SECTION_SUFFIX = ['一課', '二課', '三課', '四課'];

// 決まった乱数(毎回同じデータにする)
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

export function createEmployees(total = 5000): Employee[] {
  const rand = mulberry32(20261201);
  const pick = <T,>(list: readonly T[]) => list[Math.floor(rand() * list.length)]!;
  const date = (from: number, to: number) => {
    const y = from + Math.floor(rand() * (to - from + 1));
    const m = 1 + Math.floor(rand() * 12);
    const d = 1 + Math.floor(rand() * 28);
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  };
  const list: Employee[] = [];
  let seq = 0;
  const make = (title: string, managerId: string | null, department: string, salary: number): Employee => {
    seq += 1;
    const e: Employee = {
      id: `E${String(seq).padStart(5, '0')}`,
      employeeNo: '',
      name: `${pick(SURNAMES)} ${pick(GIVEN)}`,
      title,
      managerId,
      department,
      joinedAt: date(title === '一般' ? 2010 : 1990, title === '一般' ? 2026 : 2015),
      salary: Math.round(salary * (0.85 + rand() * 0.3)),
    };
    list.push(e);
    return e;
  };
  const ceo = make('社長', null, '本社', 3000);
  const sections: Employee[] = [];
  for (const div of DIVISIONS) {
    const head = make('本部長', ceo.id, div, 1500);
    for (const ds of DEPT_SUFFIX) {
      const dept = `${div.replace('本部', '')}${ds}`;
      const deptHead = make('部長', head.id, dept, 1100);
      for (const ss of SECTION_SUFFIX) {
        const sec = make('課長', deptHead.id, `${dept}${ss}`, 850);
        sections.push(sec);
      }
    }
  }
  // 係長を課の下に 3 人ずつ
  const leads: Employee[] = [];
  for (const sec of sections) {
    for (let i = 0; i < 3; i += 1) leads.push(make('係長', sec.id, sec.department, 650));
  }
  // 残りを係長の下に(主任 / 一般)
  let i = 0;
  while (list.length < total) {
    const lead = leads[i % leads.length]!;
    make(rand() < 0.2 ? '主任' : '一般', lead.id, lead.department, rand() < 0.2 ? 520 : 430);
    i += 1;
  }
  // 社員番号はランダムに振って、その順に並べる(階層と関係ない並び)
  const nos = list.map((_, idx) => 100000 + idx);
  for (let k = nos.length - 1; k > 0; k -= 1) {
    const j = Math.floor(rand() * (k + 1));
    [nos[k], nos[j]] = [nos[j]!, nos[k]!];
  }
  list.forEach((e, idx) => {
    e.employeeNo = String(nos[idx]);
  });
  list.sort((a, b) => a.employeeNo.localeCompare(b.employeeNo));
  return list;
}

let nextSeq = 90000;
export function createEmployee(managerId: string | null, department: string): Employee {
  nextSeq += 1;
  return {
    id: `N${nextSeq}`,
    employeeNo: String(200000 + nextSeq),
    name: '',
    title: '一般',
    managerId,
    department,
    joinedAt: new Date().toISOString().slice(0, 10),
    salary: 430,
  };
}