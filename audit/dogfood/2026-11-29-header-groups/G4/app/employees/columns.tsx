import { CalendarCheck, Contact, UserRound } from 'lucide-react';
import { numberFormatter, type GridColumn, type GridColumnGroup } from '@ishibashi0112/spreadsheet-grid/lite';
import { DEPARTMENTS, POSITIONS, type Employee } from '@/lib/types';

const deptOptions = DEPARTMENTS.map((d) => ({ value: d, label: d }));
const positionOptions = POSITIONS.map((p) => ({ value: p, label: p }));
const hours = numberFormatter({ maximumFractionDigits: 1, minimumFractionDigits: 1 });

export const employeeColumns: GridColumn<Employee>[] = [
  { key: 'id', title: '社員番号', width: 100, pinned: 'left', editable: false, filterType: 'text' },
  { key: 'name', title: '氏名', width: 130, filterType: 'text' },
  { key: 'department', title: '部署', width: 170, editor: { type: 'select', options: deptOptions }, filterType: 'set' },
  { key: 'position', title: '役職', width: 90, editor: { type: 'select', options: positionOptions }, filterType: 'set' },
  { key: 'email', title: 'メール', width: 240, filterType: 'text' },
  { key: 'extension', title: '内線', width: 80, align: 'right' },
  { key: 'joinedAt', title: '入社日', width: 120, editor: { type: 'date' }, filterType: 'date' },
  { key: 'curWorkDays', title: '出勤', width: 80, align: 'right', editor: { type: 'number', min: 0, max: 31, integer: true }, filterType: 'number' },
  { key: 'curOvertime', title: '残業', width: 90, align: 'right', editor: { type: 'number', min: 0, step: 0.5 }, valueFormatter: hours, filterType: 'number' },
  { key: 'curPaidLeave', title: '有休', width: 80, align: 'right', editor: { type: 'number', min: 0, integer: true }, filterType: 'number' },
  { key: 'prevWorkDays', title: '出勤', width: 80, align: 'right', editor: { type: 'number', min: 0, max: 31, integer: true }, filterType: 'number' },
  { key: 'prevOvertime', title: '残業', width: 90, align: 'right', editor: { type: 'number', min: 0, step: 0.5 }, valueFormatter: hours, filterType: 'number' },
  { key: 'prevPaidLeave', title: '有休', width: 80, align: 'right', editor: { type: 'number', min: 0, integer: true }, filterType: 'number' },
  { key: 'note', title: '備考', width: 200 },
];

function GroupTitle({ icon, title, width, open }: { icon: React.ReactNode; title: string; width?: number; open?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 font-semibold" data-w={width} data-open={String(open)}>
      {icon}
      {title}
    </span>
  );
}

export const employeeColumnGroups: GridColumnGroup[] = [
  {
    key: 'basic',
    title: '基本情報',
    className: 'bg-sky-50 text-sky-900 dark:bg-sky-950/60 dark:text-sky-100',
    renderHeader: (ctx) => <GroupTitle icon={<UserRound className="size-3.5" />} title={ctx.group.title} width={ctx.width} open={ctx.open} />,
    children: ['name', 'department', 'position'],
  },
  {
    key: 'contact',
    title: '連絡先',
    className: 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-100',
    collapsible: { keep: ['email'] },
    renderHeader: (ctx) => <GroupTitle icon={<Contact className="size-3.5" />} title={ctx.group.title} width={ctx.width} open={ctx.open} />,
    children: ['email', 'extension'],
  },
  {
    key: 'attendance',
    title: '勤怠',
    className: 'bg-amber-50 text-amber-900 dark:bg-amber-950/60 dark:text-amber-100',
    headerAlign: 'center',
    renderHeader: (ctx) => <GroupTitle icon={<CalendarCheck className="size-3.5" />} title={ctx.group.title} />,
    children: [
      { key: 'attCur', title: '今月', collapsible: true, children: ['curWorkDays', 'curOvertime', 'curPaidLeave'] },
      { key: 'attPrev', title: '先月', collapsible: { keep: ['prevOvertime'] }, children: ['prevWorkDays', 'prevOvertime', 'prevPaidLeave'] },
    ],
  },
];
