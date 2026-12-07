import { generateParts, type Part } from './data';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

let db: Part[] | null = null;

// 行の取得(400〜900ms)
export async function fetchParts(): Promise<Part[]> {
  await sleep(400 + Math.random() * 500);
  db ??= generateParts(3000);
  return db.map((row) => ({ ...row }));
}

// 保存(300〜700ms、FAIL_RATE の割合で失敗)
export let FAIL_RATE = 0.1;
export function setFailRate(rate: number) {
  FAIL_RATE = rate;
}
export async function saveParts(rows: Part[]): Promise<Part[]> {
  await sleep(300 + Math.random() * 400);
  if (Math.random() < FAIL_RATE) throw new Error('サーバーが混み合っています。もう一度保存してください。');
  db ??= generateParts(3000);
  for (const row of rows) {
    const index = db.findIndex((r) => r.id === row.id);
    if (index >= 0) db[index] = { ...row };
  }
  return rows.map((row) => ({ ...row }));
}
