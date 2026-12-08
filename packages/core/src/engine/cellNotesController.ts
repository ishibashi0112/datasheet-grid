// 追加(1.18.0 / 画面で書けるメモ): 利用者が画面で書くセルのメモ(cellNotes / onCellNotesChange)の本体です(React 非依存。
//   React 版・Solid 版の機能 cellNotes が作る。メモを使わない構成の初期 JS に入れないため、エンジンには持たせない)。
//   - 表: cellNotes の配列 → 行のキー × 列のキーの表(配列が変わったときだけ作り直し、メモの変わらない行は前の行の表を使う)。
//   - そのセルのメモ: 結合のセルは左上のセルのキー。データの行の値の列だけ(グループ行・ラベル行・入力行・差分の表示の削除の行・
//     合成列にはメモを付けない)。
//   - 開く: 書ける表(onCellNotesChange がある)か、そのセルにメモがあるときだけ。セルを見える所へ動かし、描いた後(次の
//     フレーム)に、セルの右へメモの画面を出します(controllers/noteEditorController)。
//   - 書く: 画面で書いた文から次の配列と変更を作り(logic/cellNotes)、onCellNotesChange へ。元に戻す(Ctrl+Z)には入れない。
//   - 変更(1.18.0 の点検 MN4-02): 開いている間に、そのセルの位置の行や列が変わった(外からの並べ替え・絞り込み・applyState・
//     serverSide の取り直し・rows の差し替え・列の入れ替え)ら、書いた文を保存して閉じます(画面が前の位置と前の番地のまま
//     別の行の横に残り、その行のメモだと思って書いていた)。表のスクロールで閉じるのと同じ。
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
import { findBodyCellElement } from '../utils/bodyCellElement';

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
  // 今の表(update で渡した値)。効いていなければ空の表。
  index: () => CellNoteIndex;
  // 描くときの表(描く途中に今の props から求める。同じ入力なら同じ表)。
  resolveIndex: (active: boolean, notes: readonly GridCellNote[] | undefined) => CellNoteIndex;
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

// 変更(1.18.0): 描いたセルの要素を探す関数は utils/bodyCellElement へ(貼り付けの案内も使う)。ここからも読めるようにします。
export { findBodyCellElement };

export const createCellNotesController = <T,>(): CellNotesController<T> => {
  let args: CellNotesControllerArgs<T> | null = null;
  let lastNotes: readonly GridCellNote[] | undefined;
  let lastActive = false;
  let currentIndex: CellNoteIndex = EMPTY_CELL_NOTE_INDEX;
  let openFrame: number | null = null;
  const editor = createNoteEditorController();
  // 開いている画面のセルの位置に、まだ同じ行と列があるか(update の後のマイクロタスクで確かめる。描く途中に書かないため)。
  let followQueued = false;
  const followTarget = () => {
    followQueued = false;
    const target = editor.getSnapshot().target;
    const current = args;
    if (target === null || current === null) {
      return;
    }
    const rowKey = current.active ? current.rowModel.getRowKey(target.cell.row) : undefined;
    if (rowKey === target.rowKey && current.orderedColumns[target.cell.col]?.key === target.columnKey) {
      return;
    }
    editor.save();
  };
  const queueFollow = () => {
    if (followQueued || !editor.isOpen()) {
      return;
    }
    followQueued = true;
    queueMicrotask(followTarget);
  };
  const cancelOpenFrame = () => {
    if (openFrame !== null) {
      cancelAnimationFrame(openFrame);
      openFrame = null;
      editor.cancelHold();
    }
  };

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

  // 表を入力から求めます(配列か効き目が変わったときだけ作り直す)。描く途中に呼べるよう、update の前の値ではなく渡した値で決めます。
  const resolveIndex = (active: boolean, input: readonly GridCellNote[] | undefined): CellNoteIndex => {
    const notes = active ? input : undefined;
    if (notes !== lastNotes || active !== lastActive) {
      lastNotes = notes;
      lastActive = active;
      currentIndex = active ? buildCellNoteIndex(notes, currentIndex) : EMPTY_CELL_NOTE_INDEX;
    }
    return currentIndex;
  };
  const refreshIndex = () => {
    resolveIndex(args?.active === true, args?.notes);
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
    // 開くまでの間にグリッドで打った文字はセルの編集を始めず、メモの文へ(MN6-01)。
    editor.holdKeys();
    // 見える所へ動かした後のセルの位置で置きます(描いた後 = 次のフレーム)。描かれていなければ表の左上。
    openFrame = requestAnimationFrame(() => {
      openFrame = null;
      const latest = args;
      const root = latest?.gridRootRef.current ?? null;
      if (latest === null || root === null) {
        editor.cancelHold();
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
      queueFollow();
    },
    index: () => {
      refreshIndex();
      return currentIndex;
    },
    resolveIndex,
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