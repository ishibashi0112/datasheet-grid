export type Department = 'Sales' | 'Engineering' | 'Marketing' | 'HR' | 'Finance' | 'Operations' | 'Legal';
export type EmploymentType = 'full-time' | 'contract' | 'part-time' | 'intern';

export type Employee = {
  id: string; // 社員番号 E00001
  name: string; // 漢字の氏名
  nameEn: string; // ローマ字
  email: string;
  department: Department;
  title: string;
  employmentType: EmploymentType;
  hireDate: string; // 'YYYY-MM-DD'
  salary: number | null; // 月給(円)
  remote: boolean;
  office: string;
  phone: string;
  notes: string;
  updatedAt: string; // サーバーが付ける ISO 時刻
};

export const DEPARTMENTS: Department[] = ['Sales', 'Engineering', 'Marketing', 'HR', 'Finance', 'Operations', 'Legal'];
export const EMPLOYMENT_TYPES: { value: EmploymentType; label: string }[] = [
  { value: 'full-time', label: 'Full-time' },
  { value: 'contract', label: 'Contract' },
  { value: 'part-time', label: 'Part-time' },
  { value: 'intern', label: 'Intern' },
];
export const OFFICES = ['Tokyo HQ', 'Osaka', 'Nagoya', 'Fukuoka', 'Sapporo', 'Remote'];
export const TITLES = ['Associate', 'Senior Associate', 'Manager', 'Senior Manager', 'Director', 'VP'];

// 保存の要求と結果(Server Action)
export type EmployeePatch = {
  id: string;
  changes: Partial<Omit<Employee, 'id' | 'updatedAt'>>;
  original: Partial<Omit<Employee, 'id' | 'updatedAt'>>;
};
export type SaveResult =
  | { ok: true; saved: string[]; failed: { id: string; reason: string }[] }
  | { ok: false; error: string };
