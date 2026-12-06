'use client';
import type { ScheduleRow } from '@/lib/schedule-data';
import { ScheduleGridNoSpan } from './schedule-grid-nospan';
import { ScheduleScreen } from '../schedule-screen';

export function NoSpanEntry(props: { lang: 'ja' | 'en'; week: string; initialRows: ScheduleRow[] }) {
  return <ScheduleScreen Grid={ScheduleGridNoSpan} {...props} />;
}
