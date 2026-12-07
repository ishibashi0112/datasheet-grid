// 取引明細のデータと、ブラウザの中の擬似サーバー

import type { GridCellNote } from '@ishibashi0112/spreadsheet-grid';

export type Txn = {
  id: string;
  /** ツリーデータの表示で使う(伝票の行の下に明細の行) */
  parentId: string | null;
  date: string;
  dept: string;
  account: string;
  memo: string;
  amount: number | null;
  person: string;
  status: string;
};

export const DEPTS = ['営業部', '経理部', '総務部', '開発部', '製造部'];
export const ACCOUNTS = ['売上高', '仕入高', '旅費交通費', '消耗品費', '通信費', '広告宣伝費', '支払手数料', '会議費'];
export const PEOPLE = ['佐藤 一郎', '鈴木 花子', '高橋 健', '田中 美咲', '伊藤 誠', '渡辺 由美', '山本 大輔', '中村 さくら'];
export const STATUSES = ['未承認', '承認済', '差戻し'];
const MEMOS = ['東京出張 新幹線代', '大阪支店 打合せ', 'コピー用紙 A4', '携帯電話 利用料', 'Web 広告 12 月分', '振込手数料', '取引先と会食', '部品の仕入れ', '展示会の出展料', 'タクシー代'];

function rand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

export function generateRows(count: number): Txn[] {
  const r = rand(42);
  const rows: Txn[] = new Array(count);
  const start = new Date(2026, 0, 1).getTime();
  let parent: string | null = null;
  for (let i = 0; i < count; i++) {
    const id = `T${String(i + 1).padStart(6, '0')}`;
    // 5 行ごとに伝票の行(親)、続く 4 行がその明細(子)
    const isHeader = i % 5 === 0;
    if (isHeader) parent = id;
    // 日付は 40 行ごとに 1 日ずつ進む(同じ日付が隣り合う = 結合の確認用)
    const d = new Date(start + Math.floor(i / 40) * 86400000);
    const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    rows[i] = {
      id,
      parentId: isHeader ? null : parent,
      date,
      dept: DEPTS[Math.floor(i / 10) % DEPTS.length]!,
      account: ACCOUNTS[Math.floor(r() * ACCOUNTS.length)]!,
      memo: isHeader ? `伝票 ${id}` : MEMOS[Math.floor(r() * MEMOS.length)]!,
      amount: Math.round(r() * 200000) + 100,
      person: PEOPLE[Math.floor(r() * PEOPLE.length)]!,
      status: STATUSES[Math.floor(r() * STATUSES.length)]!,
    };
  }
  return rows;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const delay = () => 300 + Math.random() * 500;

/** 擬似サーバーの失敗の割合(テストで 0 や 1 にする) */
export const serverConfig = { failRate: 0.1 };

function maybeFail(what: string) {
  if (Math.random() < serverConfig.failRate) throw new Error(`${what}に失敗しました(サーバーが混み合っています)`);
}

const serverNotes = new Map<string, GridCellNote>();
const noteKey = (n: { rowKey: unknown; columnKey: string }) => `${String(n.rowKey)}\u0000${n.columnKey}`;

// 最初から付いているメモ(1 つは監査の見るだけのメモ)
for (const n of [
  { rowKey: 'T000002', columnKey: 'memo', text: '領収書は後日提出' },
  { rowKey: 'T000003', columnKey: 'amount', text: '税込の金額で入力\n(経理に確認済み)' },
  { rowKey: 'T000004', columnKey: 'status', text: '監査で確認済み(変更不可)', readOnly: true },
  { rowKey: 'T150000', columnKey: 'memo', text: '遠くの行のメモ' },
] satisfies GridCellNote[]) {
  serverNotes.set(noteKey(n), n);
}

export async function fetchRows(count: number): Promise<Txn[]> {
  await sleep(delay());
  return generateRows(count);
}

export async function fetchNotes(): Promise<GridCellNote[]> {
  await sleep(delay());
  maybeFail('メモの読み込み');
  return [...serverNotes.values()];
}

export async function saveNote(change: { type: 'add' | 'edit' | 'delete'; rowKey: unknown; columnKey: string; note: GridCellNote | null }) {
  await sleep(delay());
  maybeFail('メモの保存');
  const key = noteKey(change);
  if (change.type === 'delete' || !change.note) serverNotes.delete(key);
  else serverNotes.set(key, change.note);
}

export async function saveRows(count: number) {
  await sleep(delay());
  maybeFail('明細の保存');
  return count;
}
