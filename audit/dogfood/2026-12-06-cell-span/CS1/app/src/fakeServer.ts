import type { Employee } from './types';

const DEPTS = ['営業部', '開発部', '人事部', '総務部', '経理部', '企画部', '品質保証部', '広報部'];
const TEAMS = ['第一チーム', '第二チーム', '第三チーム', '第四チーム'];
export const ROLES = ['部長', '課長', '主任', 'リーダー', '担当'] as const;
const FAMILY = ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村', '小林', '加藤', '吉田', '山田', '佐々木', '山口', '松本', '井上', '木村', '林', '斎藤', '清水'];
const GIVEN = ['太郎', '花子', '一郎', '美咲', '健太', '陽菜', '翔', '結衣', '大輔', 'さくら', '直樹', '彩', '拓也', '真由', '亮', '愛'];
const MEMOS = ['', '', '', '在宅勤務中心', '育休明け', '兼務あり', '研修中', '', '社内表彰', ''];

function rand(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

function makeEmployees(): Employee[] {
  const r = rand(42);
  const rows: Employee[] = [];
  let id = 1;
  for (const dept of DEPTS) {
    for (const team of TEAMS) {
      // 1 チームあたり 30〜45 人 → 合計 1,200 人に調整する
      const n = 38 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) {
        const y = 1995 + Math.floor(r() * 30);
        const m = 1 + Math.floor(r() * 12);
        const d = 1 + Math.floor(r() * 28);
        rows.push({
          id: id++,
          dept,
          team,
          role: i === 0 && team === '第一チーム' ? '部長' : i === 0 ? '課長' : i === 1 ? '主任' : i < 4 ? 'リーダー' : '担当',
          name: `${FAMILY[Math.floor(r() * FAMILY.length)]} ${GIVEN[Math.floor(r() * GIVEN.length)]}`,
          joinedAt: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
          // 10 人に 1 人くらい退職者(続けて並ぶこともある)
          active: r() > 0.1,
          ext: String(1000 + Math.floor(r() * 9000)),
          memo: MEMOS[Math.floor(r() * MEMOS.length)] ?? '',
        });
      }
    }
  }
  return rows.slice(0, 1200);
}

let db: Employee[] = makeEmployees();
let saveCount = 0;

const wait = (ms: number) => new Promise((res) => setTimeout(res, ms));

export const serverLog: { kind: 'fetch' | 'save'; ok: boolean; payload?: unknown }[] = [];

export async function fetchEmployees(): Promise<Employee[]> {
  await wait(800);
  serverLog.push({ kind: 'fetch', ok: true });
  return db.map((row) => ({ ...row }));
}

export type SaveItem = { id: number; changes: Partial<Employee> };

export async function saveEmployees(items: SaveItem[]): Promise<{ savedIds: number[] }> {
  await wait(600);
  saveCount += 1;
  // 5 回に 1 回は失敗する(テストで決まった回にするため window の旗も見る)
  const forceFail = (window as unknown as { __forceSaveFail?: boolean }).__forceSaveFail;
  const forceOk = (window as unknown as { __forceSaveOk?: boolean }).__forceSaveOk;
  if (forceFail || (!forceOk && saveCount % 5 === 0)) {
    serverLog.push({ kind: 'save', ok: false, payload: items });
    throw new Error('サーバーが混み合っています(擬似エラー)');
  }
  for (const item of items) {
    const i = db.findIndex((row) => row.id === item.id);
    if (i >= 0) db[i] = { ...db[i]!, ...item.changes };
  }
  serverLog.push({ kind: 'save', ok: true, payload: items });
  return { savedIds: items.map((item) => item.id) };
}

(window as unknown as { __serverLog: typeof serverLog; __db: () => Employee[] }).__serverLog = serverLog;
(window as unknown as { __db: () => Employee[] }).__db = () => db;
export function resetDb() {
  db = makeEmployees();
}
