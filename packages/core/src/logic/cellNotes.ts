// 追加(1.18.0 / 画面で書けるメモ): 利用者が画面で書いたセルのメモ(cellNotes)の表と、追加・直す・消すの次の配列です
//   (React 非依存。React 版・Solid 版の機能 cellNotes とエクスポートが使う)。
//   - buildCellNoteIndex: 配列 → 行のキー × 列のキーの表。前の表を渡すと、メモの変わらない行は前の行の表(Map)をそのまま
//     使います(本体の行は行の表の参照で描き直すかを決めるので、1 つのメモを直しても描き直すのはその行だけ)。
//   - resolveCellNoteEdit: 画面で書いた文から次の配列と変更(add / edit / delete)。空(空白だけ)はメモを消す。
//   行のキーは === で比べます(ツリーデータと同じ。数の 1 と文字の '1' は別の行)。
import type { GridCellNote, GridCellNoteChange, GridRowKey } from '../model/gridTypes.unbound';

export type CellNotesOfRow = ReadonlyMap<string, GridCellNote>;

export type CellNoteIndex = {
  // メモが 1 つ以上あるか。
  readonly active: boolean;
  // 行のメモ(列のキー → メモ)。無ければ undefined。
  getRow: (rowKey: GridRowKey) => CellNotesOfRow | undefined;
  // 1 つのセルのメモ。
  get: (rowKey: GridRowKey, columnKey: string) => GridCellNote | undefined;
  // メモが 1 つ以上ある列のキー(Solid 版の本体はメモの無い列のセルを部品の少ない形で作るので、メモのある列を知る)。
  readonly columnKeys: ReadonlySet<string>;
};

const EMPTY_COLUMN_KEYS: ReadonlySet<string> = new Set();

const EMPTY_INDEX: CellNoteIndex = {
  active: false,
  getRow: () => undefined,
  get: () => undefined,
  columnKeys: EMPTY_COLUMN_KEYS,
};

export const EMPTY_CELL_NOTE_INDEX = EMPTY_INDEX;

const sameRowNotes = (left: CellNotesOfRow, right: CellNotesOfRow): boolean => {
  if (left.size !== right.size) {
    return false;
  }
  for (const [key, note] of left) {
    if (right.get(key) !== note) {
      return false;
    }
  }
  return true;
};

// 文字でないメモ・空のメモは数えません(画面で書いたメモは空にならないが、利用側が渡した配列は分からないため)。
const isUsableNote = (note: GridCellNote | null | undefined): note is GridCellNote =>
  note !== null &&
  note !== undefined &&
  typeof note.text === 'string' &&
  note.text.trim() !== '' &&
  typeof note.columnKey === 'string';

export const buildCellNoteIndex = (
  notes: readonly GridCellNote[] | null | undefined,
  previous?: CellNoteIndex | null,
): CellNoteIndex => {
  if (!notes || notes.length === 0) {
    return EMPTY_INDEX;
  }
  const rows = new Map<GridRowKey, Map<string, GridCellNote>>();
  const columnKeys = new Set<string>();
  for (const note of notes) {
    if (!isUsableNote(note)) {
      continue;
    }
    columnKeys.add(note.columnKey);
    let row = rows.get(note.rowKey);
    if (row === undefined) {
      row = new Map();
      rows.set(note.rowKey, row);
    }
    // 同じセルに 2 つあれば後のもの(配列の後ろが新しい)。
    row.set(note.columnKey, note);
  }
  if (rows.size === 0) {
    return EMPTY_INDEX;
  }
  // 変わらない行は前の行の表を使います(本体の行の描き直しを減らす)。
  const stable = new Map<GridRowKey, CellNotesOfRow>();
  for (const [rowKey, row] of rows) {
    const before = previous?.getRow(rowKey);
    stable.set(rowKey, before !== undefined && sameRowNotes(before, row) ? before : row);
  }
  return {
    active: true,
    getRow: (rowKey) => stable.get(rowKey),
    get: (rowKey, columnKey) => stable.get(rowKey)?.get(columnKey),
    columnKeys,
  };
};

// 画面で書いた文から次の配列と変更を作ります。変わらないとき(同じ文・空のまま)は null。
//   - 無いセルに書いた: 末尾に足す(add)。
//   - あるセルの文を変えた: そのメモの text だけを替える(利用側が足した項目は残す。edit)。
//   - 空(空白だけ)にした: 抜く(delete)。
export const resolveCellNoteEdit = (
  notes: readonly GridCellNote[] | null | undefined,
  rowKey: GridRowKey,
  columnKey: string,
  text: string,
): { next: GridCellNote[]; change: GridCellNoteChange } | null => {
  const list = notes ?? [];
  // 同じセルのメモは配列の後ろのものが効いているので、後ろから探します。
  let index = -1;
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const note = list[i];
    if (note && note.rowKey === rowKey && note.columnKey === columnKey && isUsableNote(note)) {
      index = i;
      break;
    }
  }
  const previous = index >= 0 ? (list[index] ?? null) : null;
  const empty = text.trim() === '';
  if (previous === null) {
    if (empty) {
      return null;
    }
    const note: GridCellNote = { rowKey, columnKey, text };
    return { next: [...list, note], change: { type: 'add', rowKey, columnKey, note, previous: null } };
  }
  if (empty) {
    return {
      next: list.filter((_note, i) => i !== index),
      change: { type: 'delete', rowKey, columnKey, note: null, previous },
    };
  }
  if (previous.text === text) {
    return null;
  }
  const note: GridCellNote = { ...previous, text };
  const next = list.slice();
  next[index] = note;
  return { next, change: { type: 'edit', rowKey, columnKey, note, previous } };
};