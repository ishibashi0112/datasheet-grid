'use client';
import type { ScheduleRow } from '@/lib/schedule-data';
import { ScheduleGrid } from './schedule-grid';
import { ScheduleScreen } from './schedule-screen';

export function SpanEntry(props: { lang: 'ja' | 'en'; week: string; initialRows: ScheduleRow[] }) {
  return <ScheduleScreen Grid={ScheduleGrid} {...props} />;
}
