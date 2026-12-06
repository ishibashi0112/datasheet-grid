// ブラウザの中の擬似サーバー(遅延と失敗を入れる)

export type Employee = {
  id: string; // 社員番号
  name: string; // 氏名
  dept: string; // 部署
  joinDate: string; // 入社日 'YYYY-MM-DD'
  ext: string; // 内線
  memo: string; // メモ
};

export const DEPARTMENTS = [
  '総務部',
  '人事部',
  '経理部',
  '営業一部',
  '営業二部',
  '開発部',
  '品質保証部',
  '情報システム部',
] as const;

const FAMILY = ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村', '小林', '加藤', '吉田', '山田', '佐々木', '山口', '松本', '井上', '木村', '林', '斎藤', '清水'];
const GIVEN = ['太郎', '花子', '一郎', '美咲', '健太', '陽菜', '翔太', '結衣', '大輔', '真由美', '拓也', 'さくら', '直樹', '愛', '亮', '由美', '誠', '彩', '悠斗', '葵'];
const MEMOS = ['', '', '', '在宅勤務', '時短勤務', '産休中', '出向中(関連会社)', '社内報の担当', '衛生管理者', ''];

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

function makeEmployees(count: number): Employee[] {
  const rand = seeded(42);
  const list: Employee[] = [];
  for (let i = 0; i < count; i++) {
    const year = 1990 + Math.floor(rand() * 35);
    const month = 1 + Math.floor(rand() * 12);
    const day = 1 + Math.floor(rand() * 28);
    list.push({
      id: `E${String(i + 1).padStart(4, '0')}`,
      name: `${FAMILY[Math.floor(rand() * FAMILY.length)]} ${GIVEN[Math.floor(rand() * GIVEN.length)]}`,
      dept: DEPARTMENTS[Math.floor(rand() * DEPARTMENTS.length)],
      joinDate: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      ext: String(2000 + i),
      memo: MEMOS[Math.floor(rand() * MEMOS.length)],
    });
  }
  return list;
}

// サーバーの控え(保存されたもの)
let db: Employee[] = makeEmployees(800);

export type SaveRequest = { id: string; columnKeys: string[]; row: Employee }[];

declare global {
  interface Window {
    __pg4Server?: {
      saves: SaveRequest[];
      failNext: boolean;
      fetchDelay: number;
      db: () => Employee[];
    };
  }
}

const server = {
  saves: [] as SaveRequest[],
  failNext: false,
  fetchDelay: 1500,
  db: () => db,
};
window.__pg4Server = server;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function fetchEmployees(): Promise<Employee[]> {
  await wait(server.fetchDelay);
  return db.map((e) => ({ ...e }));
}

export async function saveEmployees(req: SaveRequest): Promise<void> {
  server.saves.push(JSON.parse(JSON.stringify(req)));
  await wait(600);
  if (server.failNext) {
    server.failNext = false;
    throw new Error('サーバーで保存に失敗しました(擬似)');
  }
  const byId = new Map(req.map((r) => [r.id, r.row]));
  db = db.map((e) => (byId.has(e.id) ? { ...byId.get(e.id)! } : e));
}
