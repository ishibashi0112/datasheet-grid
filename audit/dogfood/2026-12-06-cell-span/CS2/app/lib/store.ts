// 擬似のサーバー(Route Handler とサーバーコンポーネントで共有するメモリの保存先)
import 'server-only';
import { generateWeek, type ScheduleRow } from './schedule-data';

type Store = { weeks: Map<string, ScheduleRow[]>; log: Array<{ at: number; week: string; ok: boolean; rows: ScheduleRow[] }>; count: number };
const g = globalThis as unknown as { __scheduleStore?: Store };
const store: Store = (g.__scheduleStore ??= { weeks: new Map(), log: [], count: 0 });

export function getWeek(week: string): ScheduleRow[] {
  let rows = store.weeks.get(week);
  if (!rows) {
    rows = generateWeek(week);
    store.weeks.set(week, rows);
  }
  return rows;
}

export function saveRows(week: string, changed: ScheduleRow[]): { ok: boolean } {
  store.count += 1;
  // 5 回に 1 回は失敗する
  const ok = store.count % 5 !== 0;
  store.log.push({ at: Date.now(), week, ok, rows: changed });
  if (!ok) return { ok };
  const rows = getWeek(week).slice();
  for (const r of changed) {
    const i = rows.findIndex((x) => x.id === r.id);
    if (i >= 0) rows[i] = r;
  }
  store.weeks.set(week, rows);
  return { ok };
}

export function getLog() {
  return store.log;
}

export function resetStore() {
  store.weeks.clear();
  store.log.length = 0;
  store.count = 0;
}
