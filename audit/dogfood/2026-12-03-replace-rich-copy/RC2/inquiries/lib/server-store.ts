import 'server-only';
import { generateInquiries, type Inquiry } from './inquiries';

type SaveLogEntry = {
  at: string;
  ok: boolean;
  payload: unknown;
};

type Store = {
  rows: Inquiry[];
  version: number;
  log: SaveLogEntry[];
};

// globalThis so the page and the Route Handler share the same in-memory "database"
const g = globalThis as typeof globalThis & { __inquiryStore?: Store };

export function getStore(): Store {
  if (!g.__inquiryStore) {
    g.__inquiryStore = { rows: generateInquiries(1500), version: 1, log: [] };
  }
  return g.__inquiryStore;
}

export function resetStore() {
  g.__inquiryStore = { rows: generateInquiries(1500), version: 1, log: [] };
}

export function listInquiries(): Inquiry[] {
  // a fresh array of fresh objects, like rows coming back from a database
  return getStore().rows.map((row) => ({ ...row }));
}

export type InquiryPatch = { id: string; columnKeys: string[]; row: Partial<Inquiry> };

const EDITABLE: (keyof Inquiry)[] = ['subject', 'customer', 'status', 'assignee', 'priority', 'summary', 'receivedAt'];

export function applyPatches(patches: InquiryPatch[]): string[] {
  const store = getStore();
  const byId = new Map(store.rows.map((row, index) => [row.id, index]));
  const saved: string[] = [];
  for (const patch of patches) {
    const index = byId.get(patch.id);
    if (index === undefined) continue;
    const current = store.rows[index]!;
    const next: Inquiry = { ...current };
    for (const key of patch.columnKeys) {
      if (!EDITABLE.includes(key as keyof Inquiry)) continue;
      (next as Record<string, unknown>)[key] = (patch.row as Record<string, unknown>)[key];
    }
    store.rows[index] = next;
    saved.push(patch.id);
  }
  store.version += 1;
  return saved;
}
