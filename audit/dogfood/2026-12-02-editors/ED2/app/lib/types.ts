export type Expense = {
  id: number;
  /** 'YYYY-MM-DD' */
  date: string | null;
  /** 'HH:mm' */
  time: string | null;
  category: string | null;
  tags: string[];
  attendees: string[];
  amount: number | null;
  memo: string;
  /** 'YYYY-MM-DDTHH:mm' */
  approvedAt: string | null;
};

export type Person = { value: string; label: string; searchText?: string; description?: string };

export type SavePayload = {
  changes: { id: number; columnKeys: string[]; row: Expense }[];
};
