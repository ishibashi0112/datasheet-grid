import type { GridSelectEditorOption } from '@ishibashi0112/spreadsheet-grid';

export type ShiftKind = 'work' | 'remote' | 'holiday' | 'paid_leave';

export type Shift = {
  id: string;
  day: string | null; // 'YYYY-MM-DD'
  staffId: string | null;
  kind: ShiftKind;
  start: string | null; // 'HH:mm'
  end: string | null; // 'HH:mm'
  rest: string | null; // 'HH:mm'(休憩の長さ)
  approvedAt: string | null; // 'YYYY-MM-DDTHH:mm'
  note: string;
};

const FAMILY = ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村', '小林', '加藤', '吉田', '山田', '佐々木', '山口', '松本', '井上', '木村', '林', '斎藤', '清水', '山崎', '森', '池田', '橋本', '阿部'];
const FAMILY_KANA = ['さとう', 'すずき', 'たかはし', 'たなか', 'いとう', 'わたなべ', 'やまもと', 'なかむら', 'こばやし', 'かとう', 'よしだ', 'やまだ', 'ささき', 'やまぐち', 'まつもと', 'いのうえ', 'きむら', 'はやし', 'さいとう', 'しみず', 'やまざき', 'もり', 'いけだ', 'はしもと', 'あべ'];
const GIVEN = ['陽菜', '蓮', '結衣', '湊', '葵', '大翔', '凛', '悠真', '美咲', '颯太'];
const GIVEN_KANA = ['ひな', 'れん', 'ゆい', 'みなと', 'あおい', 'ひろと', 'りん', 'ゆうま', 'みさき', 'そうた'];

export const STAFF: GridSelectEditorOption[] = Array.from({ length: 50 }, (_, i) => {
  const f = i % FAMILY.length;
  const g = (i * 3) % GIVEN.length;
  const code = `E${String(1001 + i)}`;
  return {
    value: code,
    label: `${FAMILY[f]} ${GIVEN[g]}`,
    description: code,
    searchText: `${FAMILY_KANA[f]} ${GIVEN_KANA[g]}`,
  };
});

export const STAFF_LABEL = new Map(STAFF.map((o) => [o.value, o.label]));

export const KIND_OPTIONS: GridSelectEditorOption[] = [
  { value: 'work', label: '出勤' },
  { value: 'remote', label: '在宅' },
  { value: 'holiday', label: '休日' },
  { value: 'paid_leave', label: '有休' },
];
export const KIND_LABEL = new Map(KIND_OPTIONS.map((o) => [o.value, o.label]));

export const LEAVE_REASON_OPTIONS: GridSelectEditorOption[] = [
  { value: '全休', label: '全休' },
  { value: '午前半休', label: '午前半休' },
  { value: '午後半休', label: '午後半休' },
  { value: '慶弔', label: '慶弔' },
];

function pad(n: number) {
  return String(n).padStart(2, '0');
}

// 擬似乱数(毎回同じデータ)
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

export function makeShifts(): Shift[] {
  const rand = rng(42);
  const rows: Shift[] = [];
  const NOTES = ['', '', '', '', '研修', '客先訪問', '早退予定', '', '残業申請済み', ''];
  for (let d = 1; d <= 30; d++) {
    const day = `2026-11-${pad(d)}`;
    const dow = new Date(2026, 10, d).getDay();
    for (let s = 0; s < 50; s++) {
      const staff = STAFF[s]!;
      let kind: ShiftKind;
      const r = rand();
      if (dow === 0 || dow === 6) kind = r < 0.85 ? 'holiday' : 'work';
      else if (r < 0.05) kind = 'paid_leave';
      else if (r < 0.3) kind = 'remote';
      else kind = 'work';
      const off = kind === 'holiday' || kind === 'paid_leave';
      const startMin = 8 * 60 + Math.floor(rand() * 8) * 15; // 8:00〜9:45
      const endMin = startMin + 9 * 60 + Math.floor(rand() * 6) * 15;
      const approved = rand() < 0.6;
      rows.push({
        id: `${day}-${staff.value}`,
        day,
        staffId: staff.value,
        kind,
        start: off ? null : `${pad(Math.floor(startMin / 60))}:${pad(startMin % 60)}`,
        end: off ? null : `${pad(Math.floor(endMin / 60))}:${pad(endMin % 60)}`,
        rest: off ? null : '01:00',
        approvedAt: approved ? `2026-12-${pad(1 + Math.floor(rand() * 2))}T${pad(9 + Math.floor(rand() * 9))}:${pad(Math.floor(rand() * 4) * 15)}` : null,
        note: kind === 'paid_leave' ? '全休' : NOTES[Math.floor(rand() * NOTES.length)]!,
      });
    }
  }
  return rows;
}

export function toMinutes(hhmm: unknown): number | null {
  if (typeof hhmm !== 'string') return null;
  const m = /^(\d{2}):(\d{2})$/.exec(hhmm);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

export function workMinutes(row: Shift): number | null {
  const s = toMinutes(row.start);
  const e = toMinutes(row.end);
  if (s === null || e === null) return null;
  const rest = toMinutes(row.rest) ?? 0;
  const v = e - s - rest;
  return v < 0 ? null : v;
}

export function formatMinutes(v: unknown): string {
  if (typeof v !== 'number' || !Number.isFinite(v)) return '';
  const h = Math.floor(v / 60);
  const m = Math.round(v % 60);
  return `${h}:${pad(m)}`;
}
