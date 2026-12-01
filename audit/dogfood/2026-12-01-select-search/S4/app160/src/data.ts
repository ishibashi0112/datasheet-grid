import type { GridSelectEditorOption } from '@ishibashi0112/spreadsheet-grid';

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
const rand = mulberry32(20261201);
const pick = <X,>(items: readonly X[]): X => items[Math.floor(rand() * items.length)]!;

export type EquipmentKind = {
  kind: string;
  name: string;
  yomi: string;
  prefix: string;
};

export const EQUIPMENT_KINDS: EquipmentKind[] = [
  { kind: 'pump', name: '給水ポンプ', yomi: 'きゅうすいぽんぷ', prefix: 'P' },
  { kind: 'ahu', name: '空調機', yomi: 'くうちょうき', prefix: 'AC' },
  { kind: 'fan', name: '送風機', yomi: 'そうふうき', prefix: 'F' },
  { kind: 'hydrant', name: '屋内消火栓', yomi: 'おくないしょうかせん', prefix: 'FH' },
  { kind: 'generator', name: '非常用発電機', yomi: 'ひじょうようはつでんき', prefix: 'G' },
  { kind: 'substation', name: '受変電設備', yomi: 'じゅへんでんせつび', prefix: 'TR' },
  { kind: 'elevator', name: '昇降機', yomi: 'しょうこうき', prefix: 'EV' },
  { kind: 'boiler', name: '貫流ボイラー', yomi: 'かんりゅうぼいらー', prefix: 'B' },
  { kind: 'tower', name: '冷却塔', yomi: 'れいきゃくとう', prefix: 'CT' },
  { kind: 'heater', name: '電気温水器', yomi: 'でんきおんすいき', prefix: 'WH' },
];

const BUILDINGS = ['本館', '東館', '西館', '研究棟', '倉庫棟'];
const FLOORS = ['B2F', 'B1F', '1F', '2F', '3F', '4F', '5F', 'RF'];
const ROOMS = ['機械室', '電気室', 'ポンプ室', '屋上', '廊下', '発電機室', 'ボイラー室', '空調機械室'];

export type Equipment = {
  id: string;
  kind: string;
  name: string;
  code: string;
  location: string;
  oldCode: string;
  yomi: string;
};

export const equipments: Equipment[] = Array.from({ length: 800 }, (_, i) => {
  const kind = EQUIPMENT_KINDS[i % EQUIPMENT_KINDS.length]!;
  const serial = Math.floor(i / EQUIPMENT_KINDS.length) + 1;
  const code = `${kind.prefix}-${String(serial).padStart(3, '0')}`;
  const building = pick(BUILDINGS);
  return {
    id: `EQ-${String(i + 1).padStart(4, '0')}`,
    kind: kind.kind,
    name: `${kind.name} ${code}`,
    code,
    location: `${building} ${pick(FLOORS)} ${pick(ROOMS)}`,
    oldCode: `旧${kind.prefix}${String(100 + i).padStart(4, '0')}`,
    yomi: kind.yomi,
  };
});

export const equipmentById = new Map(equipments.map((e) => [e.id, e]));

// 設備の候補(800 件)。description = 設置場所、searchText = 読みがなと旧コード
export const equipmentOptions: GridSelectEditorOption[] = equipments.map((e) => ({
  value: e.id,
  label: e.name,
  description: e.location,
  searchText: `${e.yomi} ${e.oldCode}`,
  data: e,
}));
export const equipmentLabel = new Map(equipmentOptions.map((o) => [o.value, o.label]));

const INSPECTOR_NAMES: [string, string][] = [
  ['佐藤 一郎', 'さとう いちろう'],
  ['鈴木 花子', 'すずき はなこ'],
  ['高橋 健太', 'たかはし けんた'],
  ['田中 美咲', 'たなか みさき'],
  ['伊藤 大輔', 'いとう だいすけ'],
  ['渡辺 直子', 'わたなべ なおこ'],
  ['山本 翔', 'やまもと しょう'],
  ['中村 由美', 'なかむら ゆみ'],
  ['小林 誠', 'こばやし まこと'],
  ['加藤 恵', 'かとう めぐみ'],
  ['吉田 拓也', 'よしだ たくや'],
  ['山田 早苗', 'やまだ さなえ'],
  ['佐々木 亮', 'ささき りょう'],
  ['山口 陽子', 'やまぐち ようこ'],
  ['松本 浩二', 'まつもと こうじ'],
  ['井上 真理', 'いのうえ まり'],
  ['木村 隆', 'きむら たかし'],
  ['林 さくら', 'はやし さくら'],
  ['斎藤 修', 'さいとう おさむ'],
  ['清水 葵', 'しみず あおい'],
];
export const inspectorOptions: GridSelectEditorOption[] = INSPECTOR_NAMES.map(([name, yomi]) => ({
  value: name,
  label: name,
  searchText: yomi,
}));

export type Result = 'ok' | 'watch' | 'repair' | 'stop';
export const resultOptions: GridSelectEditorOption[] = [
  { value: 'ok', label: '正常' },
  { value: 'watch', label: '要観察' },
  { value: 'repair', label: '要修理' },
  { value: 'stop', label: '使用停止' },
];
export const resultLabel = new Map(resultOptions.map((o) => [o.value, o.label]));
// 結果ごとの次回点検までの日数
export const NEXT_DAYS: Record<Result, number | null> = { ok: 180, watch: 30, repair: 7, stop: null };

export type Part = { id: string; name: string; kinds: string[]; stock: number };
const PART_BASES: { name: string; kinds: string[] }[] = [
  { name: 'メカニカルシール', kinds: ['pump'] },
  { name: 'パッキン', kinds: ['pump', 'hydrant', 'boiler', 'heater'] },
  { name: 'ベアリング', kinds: ['pump', 'fan', 'ahu', 'tower'] },
  { name: 'Vベルト', kinds: ['fan', 'ahu', 'tower'] },
  { name: 'エアフィルター', kinds: ['ahu', 'fan'] },
  { name: 'ホース', kinds: ['hydrant'] },
  { name: 'ノズル', kinds: ['hydrant', 'tower'] },
  { name: '蓄電池', kinds: ['generator', 'substation'] },
  { name: '燃料フィルター', kinds: ['generator', 'boiler'] },
  { name: 'ヒューズ', kinds: ['substation', 'generator', 'elevator'] },
  { name: 'ワイヤーロープ', kinds: ['elevator'] },
  { name: 'ドアスイッチ', kinds: ['elevator'] },
  { name: 'バーナーノズル', kinds: ['boiler'] },
  { name: '充填材', kinds: ['tower'] },
  { name: 'ヒーター', kinds: ['heater', 'boiler'] },
  { name: '圧力計', kinds: ['pump', 'boiler', 'hydrant'] },
];
const SIZES = ['25A', '32A', '40A', '50A', '6204', '6305', 'A-42', 'B-50', '600×600', '12V', '24V', 'S', 'M', 'L'];
export const parts: Part[] = Array.from({ length: 320 }, (_, i) => {
  const base = PART_BASES[i % PART_BASES.length]!;
  return {
    id: `PT-${String(i + 1).padStart(4, '0')}`,
    name: `${base.name} ${pick(SIZES)}`,
    kinds: base.kinds,
    stock: Math.floor(rand() * 40),
  };
});

export type Inspection = {
  id: string;
  date: string; // YYYY-MM-DD
  equipmentId: string | null;
  location: string;
  inspector: string | null;
  result: Result | null;
  nextDate: string | null;
  partId: string | null;
  partName: string;
  note: string;
};

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00`);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

export function createInspections(count: number): Inspection[] {
  return Array.from({ length: count }, (_, i) => {
    const eq = pick(equipments);
    const result = pick<Result>(['ok', 'ok', 'ok', 'watch', 'repair', 'stop']);
    const date = addDays('2026-09-01', Math.floor(i / 6));
    const next = NEXT_DAYS[result];
    const part = rand() < 0.3 ? pick(parts.filter((p) => p.kinds.includes(eq.kind))) : null;
    return {
      id: `IN-${String(i + 1).padStart(5, '0')}`,
      date,
      equipmentId: eq.id,
      location: eq.location,
      inspector: pick(INSPECTOR_NAMES)[0],
      result,
      nextDate: next === null ? null : addDays(date, next),
      partId: part?.id ?? null,
      partName: part?.name ?? '',
      note: '',
    };
  });
}

let newSeq = 0;
export function createEmptyInspection(): Inspection {
  newSeq += 1;
  return {
    id: `NEW-${newSeq}`,
    date: '2026-12-01',
    equipmentId: null,
    location: '',
    inspector: null,
    result: null,
    nextDate: null,
    partId: null,
    partName: '',
    note: '',
  };
}
