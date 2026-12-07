// 追加(1.18.0 / 画面で書けるメモ): 利用者が画面で書くセルのメモ(cellNotes / onCellNotesChange)の本体です(React 非依存。
//   React 版・Solid 版の機能 cellNotes が作る。メモを使わない構成の初期 JS に入れないため、エンジンには持たせない)。
//   - 表: cellNotes の配列 → 行のキー × 列のキーの表(配列が変わったときだけ作り直し、メモの変わらない行は前の行の表を使う)。
//   - そのセルのメモ: 結合のセルは左上のセルのキー。データの行の値の列だけ(グループ行・ラベル行・入力行・差分の表示の削除の行・
//     合成列にはメモを付けない)。
//   - 開く: 書ける表(onCellNotesChange がある)か、そのセルにメモがあるときだけ。セルを見える所へ動かし、描いた後(次の
//     フレーム)に、セルの右へメモの画面を出します(controllers/noteEditorController)。
//   - 書く: 画面で書いた文から次の配列と変更を作り(logic/cellNotes)、onCellNotesChange へ。元に戻す(Ctrl+Z)には入れない。
import type {
  CellCoord,
  GridCellNote,
  GridCellNoteChange,
  GridColumn,
  GridRowKey,
  RowModel,
} from '../model/gridTypes.unbound';
import { buildCellNoteIndex, resolveCellNoteEdit, EMPTY_CELL_NOTE_INDEX, type CellNoteIndex } from '../logic/cellNotes';
import { isSyntheticColumnKey } from '../logic/detailRow';
import {
  createNoteEditorController,
  type NoteEditorController,
  type NoteEditorTarget,
} from '../controllers/noteEditorController';
import type { ReadonlyElementRef } from '../controllers/popoverSupport';

export type CellNotesControllerArgs<T> = {
  // 効いているか(機能あり・rowKeyGetter がある)。効いていなければ表は空で、開かない。
  active: boolean;
  notes: readonly GridCellNote[] | undefined;
  onCellNotesChange: ((next: GridCellNote[], change: GridCellNoteChange) => void) | undefined;
  rowModel: RowModel<T>;
  orderedColumns: readonly GridColumn<T>[];
  gridRootRef: ReadonlyElementRef;
  // 結合のセルの左上(結合が無ければそのまま)。
  toSpanAnchor?: ((cell: CellCoord) => CellCoord) | undefined;
  // セルを見える所へ動かす(ページの中の番号)。
  scrollToCell: (cell: CellCoord) => void;
  // 画面の名前に添えるセルの番地(「B12」)。
  describeCell: (cell: CellCoord) => string;
};

export type CellNoteTarget = {
  cell: CellCoord;
  rowKey: GridRowKey;
  columnKey: string;
  note: GridCellNote | undefined;
};

export type CellNotesController<T> = {
  update: (args: CellNotesControllerArgs<T>) => void;
  // 今の表(描くときにセルの印と文を読む)。効いていなければ空の表。
  index: () => CellNoteIndex;
  // 書ける表か(onCellNotesChange がある)。
  isWritable: () => boolean;
  // そのセル(ページの中の番号)がメモを付けられるセルなら、そのキーとメモ。付けられないセルは null。
  resolveTarget: (cell: CellCoord) => CellNoteTarget | null;
  // そのセルでメモの画面を開けるか(書ける表か、メモがある)。
  canOpen: (cell: CellCoord) => boolean;
  // メモの画面を開く(開いたら true)。
  open: (cell: CellCoord) => boolean;
  // そのセルのメモを消す(書ける表で、読み取り専用でないメモだけ)。
  remove: (cell: CellCoord) => void;
  editor: NoteEditorController;
  dispose: () => void;
};

// メモの画面を置く基準の、描いたセルの要素(行は 3 ペインに分かれるので、行のキーと列のキーで探す。展開行のカードの中の
//   入れ子のグリッドは見ない)。描かれていなければ null。
export const findBodyCellElement = (root: HTMLElement, rowKey: GridRowKey, columnKey: string): HTMLElement | null => {
  const key = String(rowKey);
  for (const row of Array.from(root.querySelectorAll<HTMLElement>('.ssg-body-row[data-row-key]'))) {
    if (row.getAttribute('data-row-key') !== key || row.closest('[data-ssg-detail]') !== null) {
      continue;
    }
    for (const cell of Array.from(row.querySelectorAll<HTMLElement>('.ssg-body-cell[data-ssg-col-key]'))) {
      if (cell.getAttribute('data-ssg-col-key') === columnKey) {
        return cell;
      }
    }
  }
  return null;
};

export const createCellNotesController = <T,>(): CellNotesController<T> => {
  let args: CellNotesControllerArgs<T> | null = null;
  let lastNotes: readonly GridCellNote[] | undefined;
  let lastActive = false;
  let currentIndex: CellNoteIndex = EMPTY_CELL_NOTE_INDEX;
  let openFrame: number | null = null;
  const cancelOpenFrame = () => {
    if (openFrame !== null) {
      cancelAnimationFrame(openFrame);
      openFrame = null;
    }
  };

  const editor = createNoteEditorController();

  const commit = (target: NoteEditorTarget, text: string) => {
    const current = args;
    if (current === null || !current.active || !current.onCellNotesChange) {
      return;
    }
    const result = resolveCellNoteEdit(current.notes, target.rowKey, target.columnKey, text);
    if (result !== null) {
      current.onCellNotesChange(result.next, result.change);
    }
  };

  const refreshIndex = () => {
    const current = args;
    const active = current?.active === true;
    const notes = active ? current?.notes : undefined;
    if (notes === lastNotes && active === lastActive) {
      return;
    }
    lastNotes = notes;
    lastActive = active;
    currentIndex = active ? buildCellNoteIndex(notes, currentIndex) : EMPTY_CELL_NOTE_INDEX;
  };

  const resolveTarget = (input: CellCoord): CellNoteTarget | null => {
    const current = args;
    if (current === null || !current.active) {
      return null;
    }
    const cell = current.toSpanAnchor?.(input) ?? input;
    const { rowModel } = current;
    if (
      rowModel.getLabelRow?.(cell.row) !== undefined ||
      rowModel.getGroupRow?.(cell.row) !== undefined ||
      rowModel.getRemovedRow?.(cell.row) !== undefined ||
      (rowModel.newRow !== undefined && rowModel.newRow.index === cell.row)
    ) {
      return null;
    }
    if (rowModel.getRow(cell.row) == null) {
      return null;
    }
    const column = current.orderedColumns[cell.col];
    if (!column || isSyntheticColumnKey(column.key)) {
      return null;
    }
    const rowKey = rowModel.getRowKey(cell.row);
    if (rowKey === undefined || rowKey === null) {
      return null;
    }
    refreshIndex();
    return { cell, rowKey, columnKey: column.key, note: currentIndex.get(rowKey, column.key) };
  };

  const isWritable = () => args?.active === true && args.onCellNotesChange !== undefined;

  const canOpen = (cell: CellCoord) => {
    const target = resolveTarget(cell);
    return target !== null && (isWritable() || target.note !== undefined);
  };

  const open = (input: CellCoord): boolean => {
    const current = args;
    const target = resolveTarget(input);
    if (current === null || target === null || !(isWritable() || target.note !== undefined)) {
      return false;
    }
    const noteTarget: NoteEditorTarget = {
      rowKey: target.rowKey,
      columnKey: target.columnKey,
      cell: target.cell,
      readOnly: !isWritable() || target.note?.readOnly === true,
      original: target.note?.text ?? '',
      cellLabel: current.describeCell(target.cell),
    };
    current.scrollToCell(target.cell);
    cancelOpenFrame();
    // 見える所へ動かした後のセルの位置で置きます(描いた後 = 次のフレーム)。描かれていなければ表の左上。
    openFrame = requestAnimationFrame(() => {
      openFrame = null;
      const latest = args;
      const root = latest?.gridRootRef.current ?? null;
      if (latest === null || root === null) {
        return;
      }
      editor.open(noteTarget, findBodyCellElement(root, noteTarget.rowKey, noteTarget.columnKey));
    });
    return true;
  };

  const remove = (input: CellCoord) => {
    const target = resolveTarget(input);
    if (target === null || target.note === undefined || target.note.readOnly === true || !isWritable()) {
      return;
    }
    commit(
      {
        rowKey: target.rowKey,
        columnKey: target.columnKey,
        cell: target.cell,
        readOnly: false,
        original: target.note.text,
        cellLabel: '',
      },
      '',
    );
  };

  return {
    update: (next) => {
      args = next;
      editor.update({ gridRootRef: next.gridRootRef, commit });
      refreshIndex();
    },
    index: () => {
      refreshIndex();
      return currentIndex;
    },
    isWritable,
    resolveTarget,
    canOpen,
    open,
    remove,
    editor,
    dispose: () => {
      cancelOpenFrame();
      editor.dispose();
    },
  };
};