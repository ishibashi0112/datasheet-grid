import { DEPARTMENTS, POSITIONS, type Employee } from './types';

const FAMILY = ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村', '小林', '加藤', '吉田', '山田', '佐々木', '山口', '松本', '井上', '木村', '林', '斎藤', '清水'];
const GIVEN = ['太郎', '花子', '翔太', '美咲', '大輔', '陽菜', '健太', '結衣', '拓海', '葵', '蓮', 'さくら', '悠真', '凛', '湊', '芽依'];
const ROMAN_FAMILY = ['sato', 'suzuki', 'takahashi', 'tanaka', 'ito', 'watanabe', 'yamamoto', 'nakamura', 'kobayashi', 'kato', 'yoshida', 'yamada', 'sasaki', 'yamaguchi', 'matsumoto', 'inoue', 'kimura', 'hayashi', 'saito', 'shimizu'];

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let cache: Employee[] | null = null;

export function getEmployees(count = 5000): Employee[] {
  if (cache && cache.length === count) return cache;
  const rand = mulberry32(42);
  const pick = <T,>(list: readonly T[]) => list[Math.floor(rand() * list.length)]!;
  const rows: Employee[] = [];
  for (let i = 0; i < count; i++) {
    const f = Math.floor(rand() * FAMILY.length);
    const given = pick(GIVEN);
    const year = 1995 + Math.floor(rand() * 30);
    const month = 1 + Math.floor(rand() * 12);
    const day = 1 + Math.floor(rand() * 28);
    const curWork = 15 + Math.floor(rand() * 7);
    const prevWork = 15 + Math.floor(rand() * 7);
    rows.push({
      id: `E${String(i + 1).padStart(5, '0')}`,
      name: `${FAMILY[f]} ${given}`,
      department: pick(DEPARTMENTS),
      position: rand() < 0.6 ? '一般' : pick(POSITIONS),
      email: `${ROMAN_FAMILY[f]}.${i + 1}@example.co.jp`,
      extension: String(1000 + Math.floor(rand() * 9000)),
      joinedAt: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      curWorkDays: curWork,
      curOvertime: Math.round(rand() * 600) / 10,
      curPaidLeave: Math.floor(rand() * 4),
      prevWorkDays: prevWork,
      prevOvertime: Math.round(rand() * 600) / 10,
      prevPaidLeave: Math.floor(rand() * 4),
      note: rand() < 0.1 ? '在宅勤務中心' : '',
    });
  }
  cache = rows;
  return rows;
}
