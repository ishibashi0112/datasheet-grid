// ファイルブラウザの行データ(フォルダとファイル)。平らな配列で、親のフォルダの id を parentId に持つ。
export type Entry = {
  id: string;
  parentId: string | null;
  name: string;
  kind: 'folder' | 'file';
  ext: string;
  /** バイト数。フォルダは null(集計で出す)。 */
  size: number | null;
  type: string;
  /** 更新日時(epoch ms)。 */
  modifiedAt: number;
  owner: string;
};

export const OWNERS = ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村', 'システム'] as const;

const TYPE_BY_EXT: Record<string, string> = {
  pdf: 'PDF 文書',
  docx: 'Word 文書',
  xlsx: 'Excel ブック',
  pptx: 'PowerPoint',
  jpg: 'JPEG 画像',
  png: 'PNG 画像',
  txt: 'テキスト',
  md: 'Markdown',
  log: 'ログ',
  ts: 'TypeScript',
  json: 'JSON',
  zip: 'ZIP 圧縮',
  mp4: 'MP4 動画',
  csv: 'CSV',
};

export const typeOfExt = (ext: string) => TYPE_BY_EXT[ext] ?? 'ファイル';
export const TYPES = ['フォルダ', ...Object.values(TYPE_BY_EXT)];

// 決まった種から同じデータを作る(テストで期待値を出せるように)。
const mulberry32 = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const FOLDER_NAMES = [
  '経理', '人事', '営業資料', '企画', '議事録', '見積', '請求書', '契約書', '2024年度', '2025年度', '2026年度',
  '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '共有', '個人', '下書き', '完成版', '素材', '画像',
  'バックアップ', '旧版', 'テンプレート', '研修', '提案書', '顧客別', '東京支社', '大阪支社', '名古屋営業所',
  'デザイン', '開発', 'テスト', 'リリース', '資料', '会議', '社内報', '広報', '総務', '法務',
];
const FILE_STEMS = [
  '議事録', '見積書', '請求書', '提案書', '売上集計', '経費精算', '設計メモ', '仕様書', '報告書', '企画書',
  '発注書', '納品書', '週報', '月報', '出張報告', '名簿', 'アンケート結果', '予算案', '進捗表', '手順書',
  'README', 'index', 'notes', 'draft', '写真', 'スクリーンショット', '録画',
];
const EXTS = ['pdf', 'docx', 'xlsx', 'pptx', 'jpg', 'png', 'txt', 'md', 'ts', 'json', 'zip', 'mp4', 'csv'];
const COMPANIES = ['山田商事', '青空物産', '東西電機', 'さくら建設', '北斗運輸', '若葉食品', '日の出印刷'];

const DAY = 86_400_000;
const START = Date.UTC(2024, 0, 1);
const END = Date.UTC(2026, 10, 30);

export type Generated = { rows: Entry[]; deepFileId: string; bigFolderIds: string[]; maxLevel: number };

export function generateEntries(total = 200_000, seed = 20261201): Generated {
  const rand = mulberry32(seed);
  const int = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
  const pick = <V>(list: readonly V[]) => list[Math.floor(rand() * list.length)] as V;
  const time = () => START + Math.floor(rand() * (END - START));
  const fileSize = (ext: string) => {
    const base = ext === 'mp4' ? 1e8 : ext === 'zip' ? 3e7 : ext === 'jpg' || ext === 'png' ? 3e6 : 2e5;
    return Math.max(20, Math.round(base * Math.exp((rand() - 0.6) * 4)));
  };

  const rows: Entry[] = [];
  const head: Entry[] = []; // 親より前に置く行(子が親より前にあってもよいことの確認)
  let seq = 0;
  const nextId = () => `n${(seq++).toString(36)}`;
  const folder = (parentId: string | null, name: string, id = nextId()): Entry => ({
    id, parentId, name, kind: 'folder', ext: '', size: null, type: 'フォルダ', modifiedAt: time(), owner: pick(OWNERS),
  });
  const file = (parentId: string, name: string, ext: string, id = nextId()): Entry => ({
    id, parentId, name: `${name}.${ext}`, kind: 'file', ext, size: fileSize(ext), type: typeOfExt(ext), modifiedAt: time(), owner: pick(OWNERS),
  });
  const randomFileName = () => {
    const stem = pick(FILE_STEMS);
    const r = rand();
    if (r < 0.3) return `${stem}_${pick(COMPANIES)}`;
    if (r < 0.6) {
      const d = new Date(time());
      return `${stem}_${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
    }
    return r < 0.8 ? `${stem}(${int(1, 9)})` : `${stem}_v${int(1, 20)}`;
  };

  // 一番上のフォルダ
  const roots = ['ホーム', '共有ドライブ', 'プロジェクト', '写真', 'システム', 'アーカイブ'].map((name) => folder(null, name));
  rows.push(...roots);
  const [home, shared, project, photos, system, archive] = roots as [Entry, Entry, Entry, Entry, Entry, Entry];

  // 数千のファイルを持つフォルダ
  const bigFolderIds: string[] = [];
  const camera = folder(photos.id, 'カメラロール');
  rows.push(camera);
  bigFolderIds.push(camera.id);
  for (let i = 1; i <= 6000; i++) {
    const f = file(camera.id, `IMG_${String(i).padStart(5, '0')}`, i % 7 === 0 ? 'mp4' : 'jpg');
    head.push(f);
  }
  const logs = folder(system.id, 'ログ');
  const access = folder(logs.id, 'アクセス');
  rows.push(logs, access);
  bigFolderIds.push(access.id);
  for (let i = 0; i < 8000; i++) {
    const d = new Date(START + i * (DAY / 8));
    head.push(file(access.id, `access-${d.toISOString().slice(0, 13).replace('T', '_')}`, 'log'));
  }
  const scan = folder(shared.id, 'スキャン');
  rows.push(scan);
  bigFolderIds.push(scan.id);
  for (let i = 1; i <= 3000; i++) rows.push(file(scan.id, `スキャン_${String(i).padStart(4, '0')}`, 'pdf'));

  // 深さ 12 の鎖(一番深いファイルは level 11 = aria-level 12)
  const chainNames = ['開発', '2026年度', '基盤チーム', 'リポジトリ', 'datasheet-grid', 'packages', 'core', 'src', 'logic', 'tree'];
  let parent = project;
  for (const name of chainNames) {
    const f = folder(parent.id, name);
    rows.push(f);
    parent = f;
  }
  const deepFile = file(parent.id, '深い階層のテスト', 'json', 'deep-file');
  rows.push(deepFile);
  rows.push(file(parent.id, 'ツリーの組み立て', 'ts'));

  // 残りは幅優先で増やす
  const queue: { entry: Entry; level: number }[] = [home, shared, project, archive, photos].map((entry) => ({ entry, level: 0 }));
  let maxLevel = 11;
  const used = () => rows.length + head.length;
  while (used() < total && queue.length > 0) {
    const item = queue.shift()!;
    const { entry, level } = item;
    const subCount = level >= 10 ? 0 : int(level < 2 ? 3 : 0, Math.max(1, 6 - Math.floor(level / 2)));
    const fileCount = int(0, level < 1 ? 5 : 28);
    const names = new Set<string>();
    for (let i = 0; i < subCount && used() < total; i++) {
      let name = pick(FOLDER_NAMES);
      while (names.has(name)) name = `${name}_${int(2, 9)}`;
      names.add(name);
      const f = folder(entry.id, name);
      rows.push(f);
      queue.push({ entry: f, level: level + 1 });
      maxLevel = Math.max(maxLevel, level + 1);
    }
    for (let i = 0; i < fileCount && used() < total; i++) {
      const ext = pick(EXTS);
      let name = randomFileName();
      while (names.has(name)) name = `${name}_${int(2, 99)}`;
      names.add(name);
      rows.push(file(entry.id, name, ext));
    }
    // 空のまま終わったフォルダは列の後ろへ回して、また子を足せるように
    if (queue.length === 0 && used() < total) queue.push(item);
  }
  return { rows: [...head, ...rows], deepFileId: deepFile.id, bigFolderIds, maxLevel };
}

let arrivalSeq = 0;
/** 新しく届いたファイル(1 秒ごと)。 */
export function createArrival(parentId: string, now = Date.now()): Entry {
  arrivalSeq += 1;
  const ext = ['pdf', 'xlsx', 'jpg', 'docx'][arrivalSeq % 4] as string;
  return {
    id: `new-${arrivalSeq}-${now}`,
    parentId,
    name: `新着_${String(arrivalSeq).padStart(4, '0')}.${ext}`,
    kind: 'file',
    ext,
    size: 1000 + ((arrivalSeq * 7919) % 5_000_000),
    type: typeOfExt(ext),
    modifiedAt: now,
    owner: 'システム',
  };
}

export const formatBytes = (value: unknown): string => {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '';
  if (value < 1024) return `${value} B`;
  if (value < 1024 ** 2) return `${(value / 1024).toFixed(1)} KB`;
  if (value < 1024 ** 3) return `${(value / 1024 ** 2).toFixed(1)} MB`;
  return `${(value / 1024 ** 3).toFixed(2)} GB`;
};

const dtf = new Intl.DateTimeFormat('ja-JP', {
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tokyo',
});
export const formatDateTime = (value: unknown): string =>
  typeof value === 'number' && Number.isFinite(value) ? dtf.format(value) : '';
