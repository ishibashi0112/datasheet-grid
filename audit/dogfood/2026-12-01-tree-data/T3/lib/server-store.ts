import 'server-only';
import { generateTasks } from './generate';
import type { Task } from './types';

type Store = {
  tasks: Task[];
  version: number;
  prefs: { closedTreeRows?: string[] | undefined };
  seq: number;
};

const g = globalThis as unknown as { __wbsStore?: Store };

function store(): Store {
  if (!g.__wbsStore) {
    const tasks = generateTasks(3000);
    g.__wbsStore = { tasks, version: 1, prefs: {}, seq: tasks.length };
  }
  return g.__wbsStore;
}

export function getTasks(): Task[] {
  return store().tasks;
}

export function getVersion(): number {
  return store().version;
}

export function getPrefs() {
  return store().prefs;
}

export function setPrefs(prefs: Store['prefs']) {
  store().prefs = prefs;
}

export function updateTasks(changed: Task[]): Task[] {
  const s = store();
  const byId = new Map(changed.map((t) => [t.id, t]));
  s.tasks = s.tasks.map((t) => byId.get(t.id) ?? t);
  s.version++;
  return s.tasks.filter((t) => byId.has(t.id));
}

export function addTask(input: Omit<Task, 'id' | 'code'> & { afterId?: string | undefined }): Task {
  const s = store();
  const id = `T-N${String(++s.seq).padStart(4, '0')}`;
  const parent = s.tasks.find((t) => t.id === input.parentId);
  const siblings = s.tasks.filter((t) => t.parentId === input.parentId).length;
  const task: Task = {
    id,
    parentId: input.parentId,
    code: parent ? `${parent.code}.${siblings + 1}` : String(siblings + 1),
    name: input.name,
    assignee: input.assignee,
    start: input.start,
    end: input.end,
    effort: input.effort,
    progress: input.progress,
    done: input.done,
  };
  // Insert after the last descendant of the parent so siblings keep order.
  const next = [...s.tasks];
  let insertAt = next.length;
  if (parent) {
    const descendants = new Set<string>([parent.id]);
    let last = next.findIndex((t) => t.id === parent.id);
    for (let i = last + 1; i < next.length; i++) {
      const pid = next[i]!.parentId;
      if (pid && descendants.has(pid)) {
        descendants.add(next[i]!.id);
        last = i;
      }
    }
    insertAt = last + 1;
  }
  next.splice(insertAt, 0, task);
  s.tasks = next;
  s.version++;
  return task;
}

export function deleteTasks(ids: string[]): string[] {
  const s = store();
  const remove = new Set(ids);
  let grew = true;
  while (grew) {
    grew = false;
    for (const t of s.tasks) {
      if (t.parentId && remove.has(t.parentId) && !remove.has(t.id)) {
        remove.add(t.id);
        grew = true;
      }
    }
  }
  s.tasks = s.tasks.filter((t) => !remove.has(t.id));
  s.version++;
  return [...remove];
}

export function moveTask(id: string, parentId: string | null): Task | null {
  const s = store();
  const task = s.tasks.find((t) => t.id === id);
  if (!task) return null;
  const moved = { ...task, parentId };
  s.tasks = s.tasks.map((t) => (t.id === id ? moved : t));
  s.version++;
  return moved;
}

export function resetStore() {
  delete g.__wbsStore;
}
