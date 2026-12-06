import type { GridColumn } from '@ishibashi0112/spreadsheet-grid/lite';
import { DAYS, addDays, type DayKey, type ScheduleRow } from '@/lib/schedule-data';

const SPAN_RE = /·\s*(\d+)d$/;

/** 「Trip Osaka · 3d」→ 3。週の外へはみ出す分は clamp で日曜までに切る */
export function daySpan(value: unknown, day: DayKey, clamp: boolean): number {
  if (typeof value !== 'string') return 1;
  const m = SPAN_RE.exec(value.trim());
  if (!m) return 1;
  const n = Number(m[1]);
  const left = DAYS.length - DAYS.indexOf(day);
  return clamp ? Math.min(n, left) : n;
}

const DAY_NAMES: Record<DayKey, string> = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' };

export function buildColumns(week: string, clamp: boolean): GridColumn<ScheduleRow>[] {
  return [
    { key: 'team', title: 'Team', width: 110, pinned: 'left', spanRows: true },
    { key: 'name', title: 'Name', width: 110, pinned: 'left' },
    ...DAYS.map((d, i): GridColumn<ScheduleRow> => ({
      key: d,
      title: `${DAY_NAMES[d]} ${addDays(week, i).slice(5).replace('-', '/')}`,
      width: 104,
      colSpan: ({ value }) => daySpan(value, d, clamp),
    })),
    { key: 'note', title: 'Note', width: 180 },
  ];
}

/** 列の並び・固定・表示を残したまま colSpan だけを差し替える */
export function withClamp(columns: GridColumn<ScheduleRow>[], clamp: boolean): GridColumn<ScheduleRow>[] {
  return columns.map((c) => {
    const d = DAYS.find((x) => x === c.key);
    if (!d) return c;
    return { ...c, colSpan: ({ value }) => daySpan(value, d, clamp) };
  });
}
