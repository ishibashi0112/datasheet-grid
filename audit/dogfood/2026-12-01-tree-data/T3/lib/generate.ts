import type { Task } from './types';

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

const PHASES = [
  'Initiation (立ち上げ)',
  'Requirements (要件定義)',
  'Basic Design (基本設計)',
  'Detailed Design (詳細設計)',
  'Development (製造)',
  'Integration Test (結合テスト)',
  'System Test (総合テスト)',
  'Go-live (本番移行)',
];

export const ASSIGNEES = [
  '佐藤 健',
  '鈴木 美咲',
  '高橋 大輔',
  '田中 陽子',
  '伊藤 翔',
  '渡辺 真由',
  '山本 拓海',
  '中村 彩',
  '小林 誠',
  '加藤 優子',
  'Emily Chen',
  'Raj Patel',
];

const AREAS = [
  'Login',
  'Order entry',
  '在庫照会',
  'Billing',
  '帳票出力',
  'User admin',
  'Search',
  'Notifications',
  '会計連携',
  'Reporting',
  'Mobile app',
  'Batch jobs',
  'Data migration',
  '権限管理',
];
const TASK_VERBS = ['Plan', 'Review', 'Design', 'Implement', 'Test', 'Document', 'Validate', 'Refine'];
const SUB_ITEMS = [
  'screen layout',
  'API spec',
  'DB schema',
  '画面遷移',
  'error handling',
  'unit tests',
  'test cases',
  'review comments',
  'performance check',
  '設計書の更新',
  'security review',
  'acceptance criteria',
];
const LEAF_ITEMS = ['draft', 'peer review', 'fix', 'sign-off', '確認', 'walkthrough', 'update ticket'];

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function generateTasks(total = 3000): Task[] {
  const rand = mulberry32(20261201);
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)]!;
  const int = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
  const tasks: Task[] = [];
  let seq = 0;
  const nextId = () => `T-${String(++seq).padStart(4, '0')}`;

  const makeLeaf = (parentId: string, code: string, name: string, windowStart: string): Task => {
    const start = addDays(windowStart, int(0, 25));
    const progress = pick([0, 0, 10, 25, 40, 50, 60, 75, 90, 100, 100]);
    return {
      id: nextId(),
      parentId,
      code,
      name,
      assignee: pick(ASSIGNEES),
      start,
      end: addDays(start, int(1, 10)),
      effort: int(1, 12) * 0.5,
      progress,
      done: progress === 100,
    };
  };

  const tasksPerPhase = 28;
  outer: for (let p = 0; p < PHASES.length; p++) {
    const phaseStart = addDays('2026-04-01', p * 30);
    const phase: Task = {
      id: nextId(),
      parentId: null,
      code: String(p + 1),
      name: PHASES[p]!,
      assignee: '佐藤 健',
      start: phaseStart,
      end: addDays(phaseStart, 40),
      effort: null,
      progress: null,
      done: false,
    };
    tasks.push(phase);
    for (let t = 0; t < tasksPerPhase; t++) {
      if (tasks.length >= total) break outer;
      const taskCode = `${p + 1}.${t + 1}`;
      const task: Task = {
        id: nextId(),
        parentId: phase.id,
        code: taskCode,
        name: `${pick(TASK_VERBS)} ${pick(AREAS)}`,
        assignee: pick(ASSIGNEES),
        start: phaseStart,
        end: addDays(phaseStart, 30),
        effort: null,
        progress: null,
        done: false,
      };
      tasks.push(task);
      const subCount = int(3, 7);
      for (let s = 0; s < subCount; s++) {
        if (tasks.length >= total) break outer;
        const subCode = `${taskCode}.${s + 1}`;
        const subName = `${task.name.split(' ').slice(1).join(' ')}: ${pick(SUB_ITEMS)}`;
        if (rand() < 0.4) {
          const sub: Task = {
            id: nextId(),
            parentId: task.id,
            code: subCode,
            name: subName,
            assignee: pick(ASSIGNEES),
            start: phaseStart,
            end: addDays(phaseStart, 30),
            effort: null,
            progress: null,
            done: false,
          };
          tasks.push(sub);
          const leafCount = int(2, 5);
          for (let l = 0; l < leafCount; l++) {
            if (tasks.length >= total) break outer;
            tasks.push(makeLeaf(sub.id, `${subCode}.${l + 1}`, `${pick(LEAF_ITEMS)}`, phaseStart));
          }
        } else {
          tasks.push(makeLeaf(task.id, subCode, subName, phaseStart));
        }
      }
    }
  }
  // Fill up to `total` with extra leaves under the last task of each phase.
  let i = 0;
  while (tasks.length < total) {
    const parents = tasks.filter((x) => x.parentId !== null && x.code.split('.').length === 2);
    const parent = parents[i % parents.length]!;
    tasks.push(makeLeaf(parent.id, `${parent.code}.x${i + 1}`, `Extra: ${pick(SUB_ITEMS)}`, parent.start));
    i++;
  }
  return tasks;
}
