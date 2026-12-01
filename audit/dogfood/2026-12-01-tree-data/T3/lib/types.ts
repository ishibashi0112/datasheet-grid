export type Task = {
  id: string;
  parentId: string | null;
  /** WBS code like 1.2.3 (informational) */
  code: string;
  name: string;
  assignee: string;
  start: string; // YYYY-MM-DD
  end: string; // YYYY-MM-DD
  effort: number | null; // person-days
  progress: number | null; // 0..100
  done: boolean;
};
