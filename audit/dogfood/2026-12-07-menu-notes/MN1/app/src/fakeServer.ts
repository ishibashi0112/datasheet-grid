// ブラウザの中の擬似サーバー(遅延 300〜800ms・10 回に 1 回失敗)
import type { GridCellNote, GridCellNoteChange } from '@ishibashi0112/spreadsheet-grid';

export type Part = {
  id: string;
  partNo: string;
  name: string;
  category: string;
  unitPrice: number | null;
  stock: number | null;
  arrivalDate: string;
  status: string;
  memo: string;
};

export type Supplier = {
  id: string;
  name: string;
  contact: string;
  phone: string;
  leadDays: number | null;
};

export type FailMode = 'random' | 'always' | 'never';

const settings: { failMode: FailMode; minDelay: number; maxDelay: number } = {
  failMode: 'random',
  minDelay: 300,
  maxDelay: 800,
};

export const serverSettings = settings;

const wait = () => new Promise<void>((resolve) => setTimeout(resolve, settings.minDelay + Math.random() * (settings.maxDelay - settings.minDelay)));

const shouldFail = () => {
  if (settings.failMode === 'always') return true;
  if (settings.failMode === 'never') return false;
  return Math.random() < 0.1;
};

export class ServerError extends Error {}

// ---- データの生成 ----
const CATEGORY = ['ボルト', 'ナット', 'ワッシャー', 'ベアリング', 'ばね', '電子部品', '樹脂部品'] as const;
const NAMES: Record<(typeof CATEGORY)[number], string[]> = {
  ボルト: ['六角ボルト', '六角穴付きボルト', '皿ボルト', '蝶ボルト', '寸切りボルト'],
  ナット: ['六角ナット', '袋ナット', 'フランジナット', '蝶ナット'],
  ワッシャー: ['平ワッシャー', 'スプリングワッシャー', '歯付きワッシャー'],
  ベアリング: ['深溝玉軸受', 'アンギュラ玉軸受', '円筒ころ軸受'],
  ばね: ['圧縮ばね', '引張ばね', 'ねじりばね'],
  電子部品: ['抵抗器', 'セラミックコンデンサ', 'ダイオード', 'リレー', 'ヒューズ'],
  樹脂部品: ['ナイロンスペーサー', 'ゴムブッシュ', '樹脂クリップ'],
};
const SIZES = ['M3', 'M4', 'M5', 'M6', 'M8', 'M10', 'M12'];
const STATUS = ['在庫あり', '発注中', '保留', '廃番'];
const MEMOS = ['', '', '', '棚 A-3', '要検品', '代替品あり', '', '取引先変更予定', ''];

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

function genParts(count: number): Part[] {
  const rnd = seeded(42);
  const parts: Part[] = [];
  for (let i = 0; i < count; i++) {
    const category = CATEGORY[Math.floor(rnd() * CATEGORY.length)]!;
    const names = NAMES[category];
    const base = names[Math.floor(rnd() * names.length)]!;
    const size = SIZES[Math.floor(rnd() * SIZES.length)]!;
    const name = category === 'ボルト' || category === 'ナット' ? `${base} ${size}×${10 + Math.floor(rnd() * 8) * 5}` : `${base} ${Math.floor(rnd() * 90) + 10}型`;
    const day = new Date(2026, 0, 1 + Math.floor(rnd() * 330));
    const iso = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
    parts.push({
      id: `part-${i + 1}`,
      partNo: `P-${String(i + 1).padStart(5, '0')}`,
      name,
      category,
      unitPrice: Math.round((rnd() * 2000 + 5) * 10) / 10,
      stock: rnd() < 0.08 ? 0 : Math.floor(rnd() * 5000),
      arrivalDate: iso,
      status: STATUS[Math.floor(rnd() * STATUS.length)]!,
      memo: MEMOS[Math.floor(rnd() * MEMOS.length)]!,
    });
  }
  return parts;
}

const db = {
  parts: genParts(3000),
  suppliers: [
    ['山田精工', '山田 太郎', '03-1234-5678', 7],
    ['東邦ファスナー', '佐藤 花子', '06-2345-6789', 5],
    ['北陸ベアリング', '鈴木 一郎', '076-345-6789', 14],
    ['中部ばね製作所', '高橋 次郎', '052-456-7890', 10],
    ['関西電子', '田中 美咲', '06-567-8901', 3],
    ['九州樹脂工業', '伊藤 健', '092-678-9012', 12],
    ['東京ねじ商会', '渡辺 由美', '03-789-0123', 2],
    ['大阪部品センター', '中村 翔', '06-890-1234', 4],
  ].map(([name, contact, phone, leadDays], i) => ({ id: `sup-${i + 1}`, name, contact, phone, leadDays }) as Supplier),
  notes: new Map<string, GridCellNote[]>([
    [
      'parts',
      [
        { rowKey: 'part-1', columnKey: 'name', text: '図面の改訂待ち(Rev.C)' },
        { rowKey: 'part-3', columnKey: 'unitPrice', text: '4 月から単価改定\n仕入先と交渉中' },
        { rowKey: 'part-5', columnKey: 'stock', text: '棚卸で差異あり(システム 120 / 実数 118)', readOnly: true },
        { rowKey: 'part-10', columnKey: 'status', text: '後継品 P-00011 に切替予定' },
      ],
    ],
    ['suppliers', [{ rowKey: 'sup-2', columnKey: 'contact', text: '月末は不在が多い' }]],
  ]),
};

const clone = <T,>(v: T): T => structuredClone(v);

export async function fetchParts(): Promise<Part[]> {
  await wait();
  return clone(db.parts);
}

export async function fetchSuppliers(): Promise<Supplier[]> {
  await wait();
  return clone(db.suppliers);
}

export async function fetchNotes(table: string): Promise<GridCellNote[]> {
  await wait();
  return clone(db.notes.get(table) ?? []);
}

export const serverLog: { at: number; kind: string; detail: unknown; ok: boolean }[] = [];

export async function saveNote(table: string, change: GridCellNoteChange): Promise<void> {
  const fail = shouldFail();
  await wait();
  serverLog.push({ at: Date.now(), kind: `saveNote:${table}`, detail: clone(change), ok: !fail });
  if (fail) throw new ServerError('サーバーに接続できませんでした(503)');
  const list = db.notes.get(table) ?? [];
  const rest = list.filter((n) => !(n.rowKey === change.rowKey && n.columnKey === change.columnKey));
  db.notes.set(table, change.note ? [...rest, clone(change.note)] : rest);
}

export async function saveParts(payload: { upserts: Part[]; deletes: string[] }): Promise<void> {
  const fail = shouldFail();
  await wait();
  serverLog.push({ at: Date.now(), kind: 'saveParts', detail: { upserts: payload.upserts.length, deletes: payload.deletes.length }, ok: !fail });
  if (fail) throw new ServerError('保存に失敗しました(500)');
  const byId = new Map(db.parts.map((p) => [p.id, p]));
  for (const p of payload.upserts) byId.set(p.id, clone(p));
  for (const id of payload.deletes) byId.delete(id);
  db.parts = [...byId.values()];
}

export function serverNotes(table: string) {
  return clone(db.notes.get(table) ?? []);
}

export async function purgeNotes(table: string, rowKeys: string[]): Promise<void> {
  await wait();
  const keys = new Set(rowKeys);
  db.notes.set(table, (db.notes.get(table) ?? []).filter((n) => !keys.has(String(n.rowKey))));
}
