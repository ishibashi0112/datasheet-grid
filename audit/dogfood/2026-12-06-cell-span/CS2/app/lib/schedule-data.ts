// 週の予定のデータ(サーバーとブラウザの両方で使う。関数を持たない値だけ)
export const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type DayKey = (typeof DAYS)[number];

export type ScheduleRow = {
  id: string;
  team: string;
  name: string;
  mon: string;
  tue: string;
  wed: string;
  thu: string;
  fri: string;
  sat: string;
  sun: string;
  note: string;
};

const TEAMS: Array<[string, string[]]> = [
  ['Sales East', ['佐藤 花子', '鈴木 一郎', '高橋 美咲', '田中 健太', '伊藤 さくら', '渡辺 大輔', '山本 葵', '中村 翔', '小林 結衣']],
  ['Sales West', ['加藤 陽菜', '吉田 拓海', '山田 莉子', '佐々木 蓮', '山口 美月', '松本 悠斗', '井上 楓']],
  ['Platform', ['木村 大和', '林 心春', '斎藤 颯太', '清水 杏', '山崎 湊', '森 紬', '池田 陸', '橋本 芽依', '阿部 樹', '石川 凛', '前田 悠真', '藤田 結菜', '小川 蒼', '後藤 美桜']],
  ['Mobile', ['岡田 朝陽', '長谷川 澪', '村上 律', '近藤 詩', '石井 新', '坂本 栞']],
  ['Design', ['遠藤 碧', '青木 柚', '藤井 奏', '西村 舞', '福田 稜']],
  ['Support', ['太田 千尋', '三浦 遥', '藤原 匠', '岡本 茜', '松田 海斗', '中川 菜々', '中野 晴', '原田 灯', '小野 隼', '田村 和', '竹内 涼', '金子 彩']],
  ['Finance', ['和田 優', '中山 誠', '石田 恵', '上田 剛']],
  ['HR', ['森田 紗希', '原 亮', '柴田 唯']],
  ['Legal', ['酒井 瞳']],
];

// 決まった値を返す乱数(週ごとに同じ予定になるように)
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

const CITIES = ['Osaka', 'Nagoya', 'Fukuoka', 'Sapporo', 'Sendai', 'Hiroshima'];
const TRAININGS = ['Onboarding', 'Security', 'Leadership', 'AWS'];

/** 複数日の予定は「ラベル · 3d」の形(始まりの曜日のセルに書き、右の曜日へ広げる) */
export function generateWeek(week: string): ScheduleRow[] {
  const seed = [...week].reduce((s, c) => s * 31 + c.charCodeAt(0), 7);
  const rand = mulberry32(seed);
  const rows: ScheduleRow[] = [];
  let n = 0;
  for (const [team, members] of TEAMS) {
    for (const name of members) {
      n += 1;
      const row: ScheduleRow = {
        id: `p${String(n).padStart(3, '0')}`,
        team,
        name,
        mon: '', tue: '', wed: '', thu: '', fri: '', sat: '', sun: '',
        note: '',
      };
      for (const d of DAYS.slice(0, 5)) row[d] = rand() < 0.6 ? 'Office' : 'Remote';
      const r = rand();
      if (r < 0.18) {
        // 出張: 水曜から 3 日
        const city = CITIES[Math.floor(rand() * CITIES.length)];
        row.wed = `Trip ${city} · 3d`;
        row.thu = '';
        row.fri = '';
        row.note = `${city} 支店`;
      } else if (r < 0.3) {
        // 研修: 月曜から 2 日
        row.mon = `Training ${TRAININGS[Math.floor(rand() * TRAININGS.length)]} · 2d`;
        row.tue = '';
      } else if (r < 0.4) {
        // 休暇: 金曜から 5 日(週の外へはみ出す)
        row.fri = 'Vacation · 5d';
        row.note = 'Back next Wed';
      } else if (r < 0.48) {
        // 出張: 木曜から 4 日(週末をまたぐ)。隠れる金曜に古い値が残っている
        const city = CITIES[Math.floor(rand() * CITIES.length)];
        row.thu = `Trip ${city} · 4d`;
        row.fri = 'Office';
      }
      rows.push(row);
    }
  }
  // チームの無い行(空の値は結ばない)
  rows.push({ id: 'p900', team: '', name: 'ゲスト 太郎', mon: '', tue: 'Office', wed: 'Office', thu: '', fri: '', sat: '', sun: '', note: 'Contractor' });
  rows.push({ id: 'p901', team: '', name: 'ゲスト 次郎', mon: 'Office', tue: '', wed: '', thu: '', fri: '', sat: '', sun: '', note: 'Contractor' });
  return rows;
}

export function weekOf(dateText?: string | null): string {
  const base = dateText && /^\d{4}-\d{2}-\d{2}$/.test(dateText) ? new Date(`${dateText}T00:00:00Z`) : new Date('2026-12-07T00:00:00Z');
  const day = base.getUTCDay();
  const diff = (day + 6) % 7; // 月曜へ
  base.setUTCDate(base.getUTCDate() - diff);
  return base.toISOString().slice(0, 10);
}

export function addDays(week: string, days: number): string {
  const d = new Date(`${week}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
