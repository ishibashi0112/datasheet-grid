// クライアントとサーバーで共有する型(関数は含めない)

export type Employee = {
  id: string; // E00001
  name: string; // 佐藤 太郎
  kana: string; // さとう たろう
  romaji: string; // Taro Sato
  email: string;
  department: string; // D101
  managerId: string | null;
  managerName: string;
  title: string;
  office: string; // TKY
  officeCode: string; // JP-13-01
  timezone: string; // Asia/Tokyo
  hireDate: string; // YYYY-MM-DD
  active: boolean;
};

export type DepartmentOption = {
  value: string;
  label: string;
  description: string;
  searchText: string;
};

export type Office = {
  id: string;
  name: string;
  code: string;
  timezone: string;
};

export type ManagerSearchItem = {
  id: string;
  name: string;
  kana: string;
  romaji: string;
  title: string;
  department: string;
};
