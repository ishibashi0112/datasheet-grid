export type Category = 'travel' | 'meals' | 'lodging' | 'supplies' | 'software' | 'other';
export type TaxCode = 'std10' | 'red8' | 'exempt';

export type Expense = {
  id: string;
  /** Server-assigned report number. null until the row is saved. */
  no: string | null;
  date: string; // YYYY-MM-DD
  category: Category | null;
  description: string;
  amount: number | null;
  taxCode: TaxCode;
  receipt: boolean;
  memo: string;
};

export type SavePayload = {
  insert: Expense[];
  update: { id: string; columnKeys: string[]; row: Expense }[];
  delete: string[];
};

export type SaveResult =
  | { ok: true; inserted: number; updated: number; deleted: number; rows: Expense[] }
  | { ok: false; error: string };
