export type Employee = {
  id: string;
  name: string;
  department: string;
  position: string;
  email: string;
  extension: string;
  joinedAt: string; // 'YYYY-MM-DD'
  // 今月
  curWorkDays: number;
  curOvertime: number;
  curPaidLeave: number;
  // 先月
  prevWorkDays: number;
  prevOvertime: number;
  prevPaidLeave: number;
  note: string;
};

export const DEPARTMENTS = ['営業部', '開発部', '人事部', '経理部', '総務部', 'マーケティング部', 'カスタマーサポート部'] as const;
export const POSITIONS = ['部長', '課長', '係長', '主任', '一般'] as const;
