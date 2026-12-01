import { DEPARTMENTS, EMPLOYMENT_TYPES, OFFICES, TITLES, type Employee } from './types';

const SURNAMES: [string, string][] = [
  ['佐藤', 'Sato'], ['鈴木', 'Suzuki'], ['高橋', 'Takahashi'], ['田中', 'Tanaka'], ['伊藤', 'Ito'],
  ['渡辺', 'Watanabe'], ['山本', 'Yamamoto'], ['中村', 'Nakamura'], ['小林', 'Kobayashi'], ['加藤', 'Kato'],
  ['吉田', 'Yoshida'], ['山田', 'Yamada'], ['佐々木', 'Sasaki'], ['山口', 'Yamaguchi'], ['松本', 'Matsumoto'],
  ['井上', 'Inoue'], ['木村', 'Kimura'], ['林', 'Hayashi'], ['斎藤', 'Saito'], ['清水', 'Shimizu'],
];
const GIVEN: [string, string][] = [
  ['健', 'Ken'], ['翔太', 'Shota'], ['美咲', 'Misaki'], ['陽菜', 'Hina'], ['大輔', 'Daisuke'],
  ['結衣', 'Yui'], ['拓海', 'Takumi'], ['さくら', 'Sakura'], ['蓮', 'Ren'], ['葵', 'Aoi'],
  ['悠真', 'Yuma'], ['美優', 'Miyu'], ['直樹', 'Naoki'], ['彩', 'Aya'], ['恵', 'Megumi'],
  ['誠', 'Makoto'], ['真由美', 'Mayumi'], ['亮', 'Ryo'], ['千尋', 'Chihiro'], ['智子', 'Tomoko'],
];

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedEmployees(count = 2000): Employee[] {
  const rand = mulberry32(20261201);
  const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rand() * arr.length)]!;
  const rows: Employee[] = [];
  for (let i = 1; i <= count; i++) {
    const [sj, se] = pick(SURNAMES);
    const [gj, ge] = pick(GIVEN);
    const id = `E${String(i).padStart(5, '0')}`;
    const y = 2005 + Math.floor(rand() * 21);
    const m = 1 + Math.floor(rand() * 12);
    const d = 1 + Math.floor(rand() * 28);
    const dept = pick(DEPARTMENTS);
    rows.push({
      id,
      name: `${sj} ${gj}`,
      nameEn: `${ge} ${se}`,
      email: `${ge.toLowerCase()}.${se.toLowerCase()}${i}@example.co.jp`,
      department: dept,
      title: pick(TITLES),
      employmentType: pick(EMPLOYMENT_TYPES).value,
      hireDate: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      salary: rand() < 0.03 ? null : 220000 + Math.floor(rand() * 60) * 10000,
      remote: rand() < 0.35,
      office: pick(OFFICES),
      phone: `03-${String(1000 + Math.floor(rand() * 9000))}-${String(1000 + Math.floor(rand() * 9000))}`,
      notes: rand() < 0.1 ? '育休中' : '',
      updatedAt: '2026-11-30T09:00:00.000Z',
    });
  }
  return rows;
}
