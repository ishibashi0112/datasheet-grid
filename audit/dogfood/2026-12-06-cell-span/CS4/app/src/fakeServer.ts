import { generateInvoices, type InvoiceLine } from './data';

// ブラウザ内の擬似サーバー(遅延と失敗あり)
let serverRows: InvoiceLine[] = generateInvoices(30);
let saveCount = 0;

export type SavePayload = { id: string; columnKeys: string[]; row: InvoiceLine }[];

declare global {
  interface Window {
    __server: {
      log: { at: number; ok: boolean; payload: SavePayload }[];
      failNext: boolean;
      failEvery5: boolean;
      rows: () => InvoiceLine[];
    };
  }
}

window.__server = {
  log: [],
  failNext: false,
  failEvery5: true,
  rows: () => serverRows,
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function fetchInvoiceLines(): Promise<InvoiceLine[]> {
  await wait(500);
  return serverRows.map((row) => ({ ...row }));
}

export async function saveInvoiceLines(payload: SavePayload): Promise<{ savedIds: string[] }> {
  await wait(600);
  saveCount += 1;
  const fail = window.__server.failNext || (window.__server.failEvery5 && saveCount % 5 === 0);
  window.__server.failNext = false;
  window.__server.log.push({ at: Date.now(), ok: !fail, payload: JSON.parse(JSON.stringify(payload)) });
  if (fail) throw new Error('サーバーが混み合っています(擬似の失敗)');
  const byId = new Map(payload.map((p) => [p.id, p.row]));
  serverRows = serverRows.map((row) => byId.get(row.id) ?? row);
  return { savedIds: payload.map((p) => p.id) };
}
