// 追加(非依存化 ③-7): グリッドのキーボード操作(キー → アクション / コールバックの写像)のコントローラです
//   (React 非依存。旧 hooks/useGridKeyboardInteractions の本体を移設)。
//   - イベントは構造的型(GridKeyboardEventLike)で受けます。React アダプタは合成イベントから
//     key / 修飾キー / nativeEvent.isComposing / target / preventDefault を詰め替え、Solid 版はネイティブ
//     KeyboardEvent をほぼそのまま渡せます。
//   - update(args) はレンダー後に毎回呼ばれる前提(hooks/useController)。handleKeyDown はイベント時点の
//     最新 args(uiState / rowModel / 列 / コールバック)を読みます。
import { isClearableSelection } from './escapeClaimController';
import { computeIsWholeGridSelected } from './clipboardController';
import { isEditingAtEvent, readLiveUiState } from './liveUiState';
import { gridActions, type GridUiAction } from '../model/gridActions';
import type {
  CellCoord,
  GridColumn,
  GridUiState,
  RowModel,
  SpreadsheetGridProps,
} from '../model/gridTypes.unbound';
import { clamp } from '../logic/geometry';
import { isImeInputTarget, isPrintableKey, shouldIgnoreGridKeydown } from '../logic/domGuards';
import { isColumnEditable, isViewCellEditable } from '../utils/permissions';
import { getSelectableRowCount, resolveEditRow, resolveFirstEditableColIndex } from '../logic/newRow';
import { resolveColumnEditor } from '../logic/columnEditor';
import { DETAIL_TOGGLE_COLUMN_KEY, resolveFirstDataColIndex } from '../logic/detailRow';
import type { CellSpanIndex, CellSpanRect } from '../logic/cellSpans';

// 追加(1.16.0 / セルの結合): キーが読む結合(engine/cellSpanController の一部)。結合が無い構成は未指定。
export type KeyboardCellSpans = {
  current: () => CellSpanIndex;
  // キーで結合に入ったときの入ったセル(anchor がその結合の左上のときだけ)。
  entryFor: (anchor: CellCoord) => CellCoord | null;
  // 範囲の起点を広げる前の起点へ(Shift+矢印で範囲の変わり方を見るときの起点)。
  rawStart?: ((start: CellCoord) => CellCoord) | undefined;
  // 追加(1.16.0 の実アプリの点検 CS1-03): 範囲の終わりを広げる前の終わりへ(Shift+矢印で動かす側)。
  rawEnd?: ((end: CellCoord) => CellCoord) | undefined;
};

export type GridKeyboardEventLike = {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  // IME 変換中(nativeEvent.isComposing)。変換中の Ctrl+Z / Y は無視します。
  isComposing: boolean;
  target: EventTarget | null;
  preventDefault: () => void;
};

export type KeyboardControllerArgs<T> = {
  uiState: GridUiState;
  // 追加(Solid 版 段階 0-1): イベントの時点の状態(store の getState。controllers/liveUiState)。省略は uiState。
  getUiState?: (() => GridUiState) | undefined;
  rowModel: RowModel<T>;
  visibleColumns: GridColumn<T>[];
  readOnly: boolean;
  canEditCell: SpreadsheetGridProps<T>['canEditCell'];
  setEditorInitialValue: (value: string) => void;
  dispatch: (action: GridUiAction) => void;
  handleCopy: () => Promise<void>;
  // 追加(1.10.0 / Excel のキー): Ctrl / ⌘ + X の切り取り(コピーして点線を出し、このグリッドへ貼ったときに元のセルを空にする)。
  //   未指定(excelShortcuts で切り取りを外した表)はブラウザの既定のまま。
  handleCut?: (() => Promise<void>) | undefined;
  // 追加(1.10.0 / Excel のキー): 切り取り以外の Excel のキー(機能の部品 excelShortcutsFeature のコマンド)。キーを使ったら
  //   true(既定の動きは部品が止める)。編集中・入力部品の中・IME の変換中には呼びません。
  onShortcutKeyDown?: ((event: GridKeyboardEventLike) => boolean) | undefined;
  // 追加(1.13.0 の実アプリでの点検 RD3-05 / RD5-07): 変更を回って着いた削除の行(印が付いている間)の表示の位置。↑ ↓ はそこから
  //   動きます(差分の表示の無い構成は未指定)。
  getChangeNavOrigin?: (() => number | null) | undefined;
  // 追加(1.10.0 / 入力行): 編集していない入力行の Escape。下書きを捨てたら true(入力行が無い構成は未指定)。
  onEscapeNewRow?: ((cell: CellCoord) => boolean) | undefined;
  // 追加(1.10.0 の実アプリの点検 E4-03): 編集していない入力行の最後の列の Tab。下書きがあれば行にして、次の入力行の最初の
  //   編集できる列(firstCol)へ移り true(エディタの Tab と同じ。グリッドの外へ出していた)。
  onTabPastNewRowDraft?: ((cell: CellCoord, firstCol: number) => boolean) | undefined;
  // 追加(F-2): Ctrl/Cmd+F で検索バーを開く(未指定ならブラウザ標準の検索に譲る)。
  openFind?: () => void;
  // 追加(1.12.0 / 検索と置換): Ctrl+H で置換の段も開いた検索バーを開く(置換が使えるときだけ。未指定ならブラウザに譲る)。
  //   ⌘+H は macOS のアプリを隠すキーなので使わない(Ctrl だけ)。
  openFindReplace?: (() => void) | undefined;
  handleCellDoubleClick: (cell: CellCoord) => void;
  // 追加(1.18.0 / 画面で書けるメモ): Shift+F2 でアクティブセルのメモの画面を開く(開いたら true)。メモを書けない表・メモの無い
  //   セル(見るだけの表)は false で、今までどおり F2 と同じく編集を始めます。
  onOpenCellNote?: ((cell: CellCoord) => boolean) | undefined;
  isWholeGridSelected: boolean;
  selectEntireGrid: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onClearSelection: () => void;
  enableClearOnDelete: boolean;
  onToggleCheckboxCell: (cell: CellCoord) => void;
  onToggleGroup: (groupKey: string) => void;
  // 追加(dogfood DU-04): 展開トグル列(合成列)のセルでの Enter / Space の開閉です。開閉したら true(展開行が無い構成は未指定)。
  onToggleDetailRow?: (cell: CellCoord) => boolean;
  // 追加(dogfood DU-01): PageUp / PageDown の移動先の行(見えている高さ 1 画面ぶん先の行)。未指定なら 10 行。
  resolvePageRow?: (fromRow: number, direction: 1 | -1) => number;
  // 追加(1.9.0 / ツリーデータ): 木の列のセルの Alt+Shift+↓(開く)/ Alt+Shift+↑(閉じる)。木の列のセルなら true(キーを使う)。
  //   ツリーデータが無い構成は未指定。
  onToggleTreeRow?: ((cell: CellCoord, open: boolean) => boolean) | undefined;
  // 追加(別視点のレビュー): Alt+↓ でアクティブセルの列の列メニューを開く。開いたら true(列メニューが無い構成は未指定)。
  openColumnMenu?: (col: number) => boolean;
  // 追加(1.1.0 / 2026-11-09 実アプリの総点検 AP-33): Shift+F10 / メニューキーでアクティブセルの右クリックメニューを開く。
  //   開いたら true(右クリックメニューが無い構成・項目が無いときは false で、ブラウザの既定のまま)。
  openContextMenu?: (cell: CellCoord) => boolean;
  // 追加(段階 2 C-N2): 最終列の Tab。その行の展開行のカードへフォーカスを移したら true(既定動作を止める)。false のときは
  //   既定動作で表の外へ出る(カードが開いていれば、既定動作の前にフォーカスを表の直後の目印へ移しておく)。展開行が無い構成は未指定。
  onTabPastLastColumn?: (viewRowIndex: number) => boolean;
  // 追加(1.3.0 / Solid 版の品質の段 2 S12-05): スクロールする要素。Home / End / Ctrl+Home / Ctrl+End / Ctrl+← / Ctrl+→ で
  //   固定した端の列へ移ったとき、中央の横のスクロールもその端へ戻します(Excel と同じ)。省略 = 戻さない。
  scrollContainerRef?: { readonly current: HTMLElement | null } | undefined;
  // 追加(1.16.0 / セルの結合): 結合したセルを 1 つのセルとして飛ぶ(結合の無い構成は未指定)。
  cellSpans?: KeyboardCellSpans | undefined;
  // 追加(1.17.0 / 見出しのフィルター欄): 表の最初の行(結合ならその上の端が最初の行)で修飾キーの無い ↑。その列の見出しの
  //   フィルター欄へ移ったら true(欄の無い構成・欄の無い列は false で、今までどおり動かない)。
  //   変更(1.17.0 の実アプリの点検 HF1-02 / HF3-03): 行の無い表(絞り込みで 0 行)の ↑ は null で呼びます(最後にいた欄へ)。
  onArrowUpFromFirstRow?: ((cell: CellCoord | null) => boolean) | undefined;
};

// 追加(dogfood DU-01): Home / Ctrl+Home / Ctrl+← で止まる先頭の列は、操作用の合成列(行ドラッグのハンドル列・展開トグル列)を
//   飛ばした最初の列です(← ではこれまでどおり合成列へも移れる)。自動グループ列は値を出す列なので止まります。
const DEFAULT_PAGE_ROWS = 10;

// 追加(label-row ③): 縦移動ではラベル行(セルを持たない)に止まらず、同じ向きに読み飛ばします。
//   端までラベル行しか無ければ fallback に留まります(getLabelRow 未定義 = ラベル行なしでは従来どおり)。
const skipLabelRows = <T,>(rowModel: RowModel<T>, candidateRow: number, step: 1 | -1, fallback: number): number => {
  if (!rowModel.getLabelRow) {
    return candidateRow;
  }
  const rowCount = rowModel.getRowCount();
  let candidate = candidateRow;
  while (candidate >= 0 && candidate < rowCount && rowModel.getLabelRow(candidate)) {
    candidate += step;
  }
  return candidate >= 0 && candidate < rowCount ? candidate : fallback;
};

// 追加(dogfood DU-01 / DU-16): 端の行(ラベル行を飛ばした最初の行)と端の列(操作用の合成列を飛ばした最初の列)。
const firstRowIndex = <T,>(rowModel: RowModel<T>): number => skipLabelRows(rowModel, 0, 1, 0);
const firstColIndex = <T,>(visibleColumns: GridColumn<T>[]): number => resolveFirstDataColIndex(visibleColumns);

// 追加(段階 2 lite-2): 最初のデータのセルです(ラベル行と操作用の合成列を飛ばす)。Tab の最初の止まり先(DU-16)と同じで、
//   全選択(Ctrl+A / 左上の角)の後のアクティブセルにも使います(これまでは (0, 0) で、枠が合成列やラベル行に乗っていた)。
export const resolveFirstDataCell = <T,>(rowModel: RowModel<T>, visibleColumns: GridColumn<T>[]): CellCoord => ({
  row: firstRowIndex(rowModel),
  col: firstColIndex(visibleColumns),
});

export type KeyboardController<T> = {
  update: (args: KeyboardControllerArgs<T>) => void;
  handleKeyDown: (event: GridKeyboardEventLike) => Promise<void>;
};

export const createKeyboardController = <T,>(): KeyboardController<T> => {
  let args: KeyboardControllerArgs<T> | null = null;

  const update = (next: KeyboardControllerArgs<T>) => {
    args = next;
  };

  // 追加(別視点のレビュー): 横の移動の行です。ラベル行なら近いデータ行(上、無ければ下)へ寄せます(範囲の終わりがラベル行の
  //   とき = 末尾がラベル行の表で全選択した後など、横に広げるとアクティブセルがラベル行に乗っていた)。
  const nearestDataRow = (rowModel: RowModel<T>, row: number): number =>
    skipLabelRows(rowModel, row, -1, skipLabelRows(rowModel, row, 1, row));

  // 追加(dogfood DU-01): 端の行(ラベル行を飛ばした最後の行)。最初の行 / 列はモジュール直下の firstRowIndex / firstColIndex。
  // 変更(1.10.0 / 入力行): 入力行はデータの行が 1 つも無いときだけ端の行です(Ctrl+↓ / Ctrl+End は最後のデータの行へ)。
  const lastRowIndex = (rowModel: RowModel<T>): number => {
    const selectable = getSelectableRowCount(rowModel);
    const last = (selectable > 0 ? selectable : rowModel.getRowCount()) - 1;
    return skipLabelRows(rowModel, last, -1, last);
  };

  // 移動先のセルへアクティブセルを移します(Shift で範囲拡張。起点は今の範囲の起点か、無ければアクティブセル)。
  const commitMove = (currentCell: CellCoord, nextCell: CellCoord, extendSelection: boolean) => {
    if (args === null) {
      return;
    }
    const { dispatch } = args;
    const uiState = readLiveUiState(args);
    if (extendSelection) {
      const anchor =
        uiState.selection?.type === 'cell'
          ? uiState.selection.range.start
          : currentCell;
      // 変更(1.19.0 / 複数の範囲): Shift + 矢印は最後の範囲だけを広げ、足した範囲は残します。
      dispatch(gridActions.startSelection(anchor, uiState.extraSelections ? 'keep' : undefined));
      dispatch(gridActions.updateSelection(nextCell));
      dispatch(gridActions.endSelection());
      dispatch(gridActions.activateCell(nextCell));
      return;
    }
    dispatch(gridActions.startSelection(nextCell));
    dispatch(gridActions.endSelection());
    dispatch(gridActions.activateCell(nextCell));
  };

  // 追加(dogfood DU-16): アクティブセルが無いとき(Tab でグリッドに入った直後など)の最初の移動キーは、先頭のセル
  //   (ラベル行を飛ばした最初の行 × 操作用の合成列を飛ばした最初の列)に止まります。これまでは (0, 0) から 1 つ動いた
  //   セル(↓ なら A2、→ / Tab なら B1)へ行き、A1 に止まれませんでした。止まったら true。
  const activateFirstCellIfNone = (): boolean => {
    if (args === null || readLiveUiState(args).activeCell) {
      return false;
    }
    const { rowModel, visibleColumns } = args;
    if (rowModel.getRowCount() === 0 || visibleColumns.length === 0) {
      return true;
    }
    const first = resolveFirstDataCell(rowModel, visibleColumns);
    commitMove(first, first, false);
    return true;
  };

  // 動かす側のセル。Shift で範囲を広げるときは範囲の終わり(ドラッグ / Shift+クリックで選んだ範囲でも、その終わりから
  //   広げる。これまではアクティブセル = 起点から数え直して範囲が縮んでいた)、それ以外はアクティブセルです。
  //   キー操作だけで広げた範囲はアクティブセルが範囲の終わりなので、これまでと同じです。
  const movingCell = (extendSelection: boolean): CellCoord => {
    const uiState = args === null ? undefined : readLiveUiState(args);
    if (extendSelection && uiState?.selection?.type === 'cell') {
      // 変更(1.16.0 の実アプリの点検 CS1-03): 結合で広げた終わりは広げる前の終わりから動きます。
      const end = uiState.selection.range.end;
      return args?.cellSpans?.rawEnd?.(end) ?? end;
    }
    return uiState?.activeCell ?? { row: 0, col: 0 };
  };

  // 追加(1.16.0 / セルの結合): 結合したセルから出る起点(結合の端。横へ出るときは入った行、縦へ出るときは入った列)。
  const spanExitOrigin = (current: CellCoord, deltaRow: number, deltaCol: number): CellCoord => {
    const spans = args?.cellSpans;
    const index = spans?.current();
    if (!spans || !index?.active) {
      return current;
    }
    const span = index.getSpan(current.row, current.col);
    if (span === null) {
      return current;
    }
    const entry = spans.entryFor({ row: span.top, col: span.left }) ?? { row: span.top, col: span.left };
    if (deltaRow > 0) {
      return { row: span.bottom, col: entry.col };
    }
    if (deltaRow < 0) {
      return { row: span.top, col: entry.col };
    }
    if (deltaCol > 0) {
      return { row: entry.row, col: span.right };
    }
    if (deltaCol < 0) {
      return { row: entry.row, col: span.left };
    }
    return current;
  };

  // 追加(1.16.0 / セルの結合): Shift で広げた範囲が結合のせいで変わらないときは、範囲が変わるまで同じ向きに進めます(縮めるときに
  //   結合の手前で止まらず、結合の向こうまで縮む = Excel と同じ)。
  const advanceUntilRangeChanges = (anchor: CellCoord, nextCell: CellCoord, step: (cell: CellCoord) => CellCoord): CellCoord => {
    const index = args?.cellSpans?.current();
    const live = args === null ? null : readLiveUiState(args);
    if (!index?.active || live?.selection?.type !== 'cell') {
      return nextCell;
    }
    const rectOf = (start: CellCoord, end: CellCoord): CellSpanRect =>
      index.expandRect({
        top: Math.min(start.row, end.row),
        bottom: Math.max(start.row, end.row),
        left: Math.min(start.col, end.col),
        right: Math.max(start.col, end.col),
      });
    const current = rectOf(live.selection.range.start, live.selection.range.end);
    let probe = nextCell;
    for (;;) {
      const rect = rectOf(anchor, probe);
      if (rect.top !== current.top || rect.bottom !== current.bottom || rect.left !== current.left || rect.right !== current.right) {
        return probe;
      }
      const further = step(probe);
      if (further.row === probe.row && further.col === probe.col) {
        return probe;
      }
      probe = further;
    }
  };

  // active cell の移動(Shift で範囲拡張)。行 / 列とも端で clamp します。
  const moveActiveCell = (
    deltaRow: number,
    deltaCol: number,
    extendSelection: boolean,
  ) => {
    if (args === null) {
      return;
    }
    const { rowModel, visibleColumns } = args;
    const rowCount = rowModel.getRowCount();
    if (rowCount === 0 || visibleColumns.length === 0) {
      return;
    }
    if (activateFirstCellIfNone()) {
      return;
    }
    let currentCell = movingCell(extendSelection);
    if (deltaRow !== 0 && !extendSelection) {
      const origin = args.getChangeNavOrigin?.() ?? null;
      if (origin !== null) {
        currentCell = { row: origin, col: currentCell.col };
      }
    }
    // 追加(1.16.0 / セルの結合): 結合したセルからは結合の端から動きます(結合を 1 つのセルとして飛ぶ)。
    const origin = extendSelection ? currentCell : spanExitOrigin(currentCell, deltaRow, deltaCol);
    const step = (from: CellCoord): CellCoord => {
      let nextRow = clamp(from.row + deltaRow, 0, rowCount - 1);
      nextRow =
        deltaRow !== 0
          ? skipLabelRows(rowModel, nextRow, deltaRow > 0 ? 1 : -1, from.row)
          : nearestDataRow(rowModel, nextRow);
      return {
        row: nextRow,
        col: clamp(from.col + deltaCol, 0, visibleColumns.length - 1),
      };
    };
    let nextCell = step(origin);
    if (extendSelection) {
      const live = readLiveUiState(args);
      // 変更(1.16.0 の別視点のレビュー M2): 起点は結合で広げる前の起点(広げた範囲の角ではなく)。
      const anchor =
        live.selection?.type === 'cell'
          ? (args.cellSpans?.rawStart?.(live.selection.range.start) ?? live.selection.range.start)
          : currentCell;
      nextCell = advanceUntilRangeChanges(anchor, nextCell, step);
    } else if (nextCell.row === origin.row && nextCell.col === origin.col && origin !== currentCell) {
      // 結合が表の端にかかっていて出られないときは動かない(結合の中の行へ移らない)。
      return;
    }
    commitMove(currentCell, nextCell, extendSelection);
  };

  // 追加(dogfood DU-01): 端 / 1 画面ぶんの移動(Excel と同じキー)。row / col は移動先を返す関数で、今のセルを受けます。
  //   アクティブセルが無いときは先頭のセルから数えます(Ctrl+End などは無くても端へ行く)。
  const jumpActiveCell = (
    resolve: (current: CellCoord, rowModel: RowModel<T>, visibleColumns: GridColumn<T>[]) => CellCoord,
    extendSelection: boolean,
    // 追加(1.3.0 / S12-05): 端の列へ移すキー(Home / End / Ctrl+← / Ctrl+→)のとき、その向き。
    edge?: 'start' | 'end',
  ) => {
    if (args === null) {
      return;
    }
    const { rowModel, visibleColumns } = args;
    const uiState = readLiveUiState(args);
    if (rowModel.getRowCount() === 0 || visibleColumns.length === 0) {
      return;
    }
    let currentCell = uiState.activeCell
      ? movingCell(extendSelection)
      : { row: firstRowIndex(rowModel), col: firstColIndex(visibleColumns) };
    // 追加(1.16.0 の実アプリの点検 CS1-04): 結合に入ったセルからの端のキー(Home / End / Ctrl+矢印)は、入った行(縦は入った列)
    //   から動きます(矢印で結合から出るときと同じ。結合の一番上の行へ移っていた)。
    if (!extendSelection && uiState.activeCell !== null) {
      const entered = args.cellSpans?.entryFor(uiState.activeCell) ?? null;
      if (entered !== null) {
        currentCell = entered;
      }
    }
    const next = resolve(currentCell, rowModel, visibleColumns);
    const col = clamp(next.col, 0, visibleColumns.length - 1);
    commitMove(
      currentCell,
      {
        row: nearestDataRow(rowModel, clamp(next.row, 0, rowModel.getRowCount() - 1)),
        col,
      },
      extendSelection && uiState.activeCell !== null,
    );
    // 変更(1.3.0 / Solid 版の品質の段 2 S12-05): 固定した列はいつも見えているので、セルを見せるスクロールは横へ動かしません。
    //   右端までスクロールした後の Ctrl+Home で左の固定列へ移っても、中央は右端のままでした(Excel は左上へ戻る)。端の列へ
    //   移すキーで、移った先が同じ側の固定列なら、中央の横のスクロールもその端へ戻します。
    const element = edge === undefined ? null : (args.scrollContainerRef?.current ?? null);
    const pinned = visibleColumns[col]?.pinned;
    if (element !== null && (edge === 'start' ? pinned === 'left' : pinned === 'right')) {
      element.scrollLeft = edge === 'start' ? 0 : Math.max(element.scrollWidth - element.clientWidth, 0);
    }
  };

  const resolvePageTarget = (current: CellCoord, rowModel: RowModel<T>, direction: 1 | -1): number => {
    const rowCount = rowModel.getRowCount();
    const raw = args?.resolvePageRow
      ? args.resolvePageRow(current.row, direction)
      : current.row + direction * DEFAULT_PAGE_ROWS;
    // 少なくとも 1 行は動かします(見えている高さより高い行など)。
    const moved = direction > 0 ? Math.max(raw, current.row + 1) : Math.min(raw, current.row - 1);
    const clamped = clamp(moved, 0, rowCount - 1);
    // ラベル行に当たったら同じ向きへ読み飛ばし、先がラベル行だけなら逆向きに戻って最寄りの行へ(無ければ今の行)。
    const forward = skipLabelRows(rowModel, clamped, direction, -1);
    if (forward >= 0) {
      return forward;
    }
    const backward = skipLabelRows(rowModel, clamped, direction > 0 ? -1 : 1, current.row);
    return backward;
  };

  const handleKeyDown = async (event: GridKeyboardEventLike) => {
    if (args === null) {
      return;
    }
    const {
      rowModel,
      visibleColumns,
      readOnly,
      canEditCell,
      setEditorInitialValue,
      dispatch,
      handleCopy,
      openFind,
      handleCellDoubleClick,
      selectEntireGrid,
      onUndo,
      onRedo,
      onClearSelection,
      enableClearOnDelete,
      onToggleCheckboxCell,
      onToggleGroup,
      onToggleDetailRow,
    } = args;
    // 変更(Solid 版 段階 0-1): 状態はイベントの時点の store から読みます(getUiState が無いときは update で受けた値)。
    //   全選択かどうかも同じ状態から求めます(レンダー中に求めた isWholeGridSelected と同じ計算)。
    const uiState = readLiveUiState(args);
    const isWholeGridSelected = args.getUiState
      ? computeIsWholeGridSelected(uiState.selection, getSelectableRowCount(rowModel), visibleColumns.length)
      : args.isWholeGridSelected;

    // 入力部品(input / textarea / select / button / contenteditable)配下では発火させません。
    if (shouldIgnoreGridKeydown(event.target)) {
      return;
    }
    // 編集中はエディタがキーを扱います(描いた時点か今のどちらかで編集中なら扱わない。controllers/liveUiState)。
    if (isEditingAtEvent(args)) {
      return;
    }
    // 追加(G-2): 入力受け(imeDirectInput)で IME の変換中のキー(候補の選択 / 変換確定の Enter 等)は IME の操作なので
    //   グリッドでは扱いません(セル移動や編集開始に使わない)。
    if (event.isComposing && isImeInputTarget(event.target)) {
      return;
    }

    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'c') {
      event.preventDefault();
      await handleCopy();
      return;
    }
    // 追加(1.10.0 / Excel のキー): 切り取り。
    if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'x' && args.handleCut) {
      event.preventDefault();
      await args.handleCut();
      return;
    }
    // 追加(F-2): セル内検索(グリッドにフォーカスがあるときだけ横取り)。
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f' && openFind) {
      event.preventDefault();
      openFind();
      return;
    }
    if (event.ctrlKey && !event.metaKey && !event.altKey && event.key.toLowerCase() === 'h' && args.openFindReplace) {
      event.preventDefault();
      args.openFindReplace();
      return;
    }

    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') {
      event.preventDefault();
      if (isWholeGridSelected) {
        dispatch(gridActions.clearSelection());
        dispatch(gridActions.activateCell(null));
        return;
      }
      selectEntireGrid();
      return;
    }

    if ((event.ctrlKey || event.metaKey) && !event.isComposing) {
      if (event.key.toLowerCase() === 'z') {
        event.preventDefault();
        if (event.shiftKey) {
          onRedo();
        } else {
          onUndo();
        }
        return;
      }
      if (event.key.toLowerCase() === 'y' && !event.shiftKey) {
        event.preventDefault();
        onRedo();
        return;
      }
    }
    // 追加(1.10.0 / Excel のキー): 下へコピー・右へコピー・今日の日付・行を選ぶ・列を選ぶ(機能の部品)。
    if (args.onShortcutKeyDown?.(event)) {
      return;
    }

    // 追加(dogfood DU-01): Excel と同じ端 / 1 画面ぶんの移動です(Shift で範囲を広げる)。Ctrl / ⌘ + 矢印 = その向きの端の
    //   行 / 列、Home / End = 行の先頭 / 末尾の列、Ctrl / ⌘ + Home / End = 先頭 / 末尾のセル、PageUp / PageDown = 1 画面ぶん上 / 下。
    //   これまでは Ctrl+矢印が 1 つだけ動き、ほかは何もしませんでした(端は表の端。値の切れ目では止まらない)。
    //   先頭の列は操作用の合成列(行ドラッグのハンドル列・展開トグル列)を飛ばし、行はラベル行を飛ばします。
    const ctrlOrMeta = event.ctrlKey || event.metaKey;
    // 追加(別視点のレビュー): Alt+↓(Mac は Option+↓)でアクティブセルの列の列メニューを開きます(Excel のフィルターの
    //   ドロップダウンと同じキー)。見出しの ⋮ は Tab の順番に入れない(DF-08)ので、キーボードの入口です。開けなければ ↓ のまま。
    // 追加(1.1.0 / AP-33): Shift+F10 / メニューキー(ContextMenu)でアクティブセルの右クリックメニューを開きます(Windows の
    //   慣例。Mac の Chrome / Safari にはこのキーが無い)。開けなければブラウザの既定(標準のメニュー)のままです。
    if (
      (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) &&
      !ctrlOrMeta &&
      !event.altKey &&
      uiState.activeCell &&
      args.openContextMenu?.(uiState.activeCell)
    ) {
      event.preventDefault();
      return;
    }
    // 追加(1.9.0 / ツリーデータ): 木の列のセルで Alt+Shift+↓ が開く・Alt+Shift+↑ が閉じる(Mac は Option。Enter は編集なので
    //   使わない)。
    if (
      (event.key === 'ArrowDown' || event.key === 'ArrowUp') &&
      event.altKey &&
      event.shiftKey &&
      !ctrlOrMeta &&
      uiState.activeCell &&
      args.onToggleTreeRow?.(uiState.activeCell, event.key === 'ArrowDown')
    ) {
      event.preventDefault();
      return;
    }
    if (
      event.key === 'ArrowDown' &&
      event.altKey &&
      !ctrlOrMeta &&
      !event.shiftKey &&
      uiState.activeCell &&
      args.openColumnMenu?.(uiState.activeCell.col)
    ) {
      event.preventDefault();
      return;
    }
    if (ctrlOrMeta && !event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
      event.preventDefault();
      const toLast = event.key === 'ArrowDown';
      jumpActiveCell(
        (current, model) => ({ row: toLast ? lastRowIndex(model) : firstRowIndex(model), col: current.col }),
        event.shiftKey,
      );
      return;
    }
    if (ctrlOrMeta && !event.altKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      event.preventDefault();
      const toLast = event.key === 'ArrowRight';
      jumpActiveCell(
        (current, _model, columns) => ({ row: current.row, col: toLast ? columns.length - 1 : firstColIndex(columns) }),
        event.shiftKey,
        toLast ? 'end' : 'start',
      );
      return;
    }
    if ((event.key === 'Home' || event.key === 'End') && !event.altKey) {
      event.preventDefault();
      const toLast = event.key === 'End';
      jumpActiveCell(
        (current, model, columns) => ({
          row: ctrlOrMeta ? (toLast ? lastRowIndex(model) : firstRowIndex(model)) : current.row,
          col: toLast ? columns.length - 1 : firstColIndex(columns),
        }),
        event.shiftKey,
        toLast ? 'end' : 'start',
      );
      return;
    }
    if ((event.key === 'PageDown' || event.key === 'PageUp') && !ctrlOrMeta && !event.altKey) {
      event.preventDefault();
      if (activateFirstCellIfNone()) {
        return;
      }
      const direction = event.key === 'PageDown' ? 1 : -1;
      // 変更(1.16.0 の別視点のレビュー M3): 結合したセルからは結合の端(PageDown は下の端・PageUp は上の端)から数えます
      //   (1 画面より高い結合では、左上から数えると同じ結合の中に着いて動かなかった)。
      jumpActiveCell((current, model) => {
        const origin = event.shiftKey ? current : spanExitOrigin(current, direction, 0);
        return { row: resolvePageTarget(origin, model, direction), col: origin.col };
      }, event.shiftKey);
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      // 追加(1.17.0 / 見出しのフィルター欄): 最初の行の ↑ はその列の見出しのフィルター欄へ。
      if (
        !event.shiftKey &&
        !event.altKey &&
        !ctrlOrMeta &&
        args.onArrowUpFromFirstRow !== undefined &&
        (uiState.activeCell
          ? spanExitOrigin(uiState.activeCell, -1, 0).row <= firstRowIndex(args.rowModel) &&
            args.onArrowUpFromFirstRow(uiState.activeCell)
          : args.rowModel.getRowCount() === 0 && args.onArrowUpFromFirstRow(null))
      ) {
        return;
      }
      moveActiveCell(-1, 0, event.shiftKey);
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      moveActiveCell(1, 0, event.shiftKey);
      return;
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      moveActiveCell(0, -1, event.shiftKey);
      return;
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      moveActiveCell(0, 1, event.shiftKey);
      return;
    }
    if (event.key === 'Tab') {
      // 列の端(最終列で Tab / 先頭列で Shift+Tab)は既定動作に任せ、フォーカスをグリッド外へ出します
      //   (キーボードトラップ回避。WCAG 2.1.2 / 監査 C-5)。端以外は従来どおりアクティブセル移動。
      // 変更(dogfood DU-16): アクティブセルが無いときの Tab は先頭のセルに止まります(Shift+Tab はグリッドの外へ)。
      //   変更(別視点のレビュー): 行や列が 0 件なら止まるセルが無いので、Tab は既定の動きのまま外へ出します(止めると出られなかった)。
      if (!uiState.activeCell && !event.shiftKey) {
        if (args.rowModel.getRowCount() === 0 || args.visibleColumns.length === 0) {
          return;
        }
        event.preventDefault();
        activateFirstCellIfNone();
        return;
      }
      // 変更(1.16.0 / セルの結合): 横に結合したセルは結合の端の列で数えます。
      const tabSpan = uiState.activeCell
        ? (args.cellSpans?.current().getSpan(uiState.activeCell.row, uiState.activeCell.col) ?? null)
        : null;
      const currentCol = tabSpan ? (event.shiftKey ? tabSpan.left : tabSpan.right) : (uiState.activeCell?.col ?? 0);
      // 変更(1.0.2 / 2026-11-09 実アプリの総点検 F-04): 先頭の端は操作用の合成列を飛ばした最初の列(Home / Ctrl+← と同じ)。
      //   これまでは先頭のデータ列の Shift+Tab で行ドラッグのハンドル列に止まり、外へ出るのにもう 1 回要りました。
      const atEdge = event.shiftKey
        ? currentCol <= firstColIndex(args.visibleColumns)
        : currentCol >= args.visibleColumns.length - 1;
      if (atEdge) {
        // 変更(段階 2 C-N2): 最終列の Tab は、その行のカードが開いていればカードの中へ(無ければ別の行のカードを飛ばして外へ)。
        //   追加(1.10.0 の実アプリの点検 E4-03): 入力行の下書きは行にして次の入力行へ(空の入力行は今までどおり外へ)。
        if (
          !event.shiftKey &&
          uiState.activeCell &&
          (args.onTabPastLastColumn?.(uiState.activeCell.row) ||
            args.onTabPastNewRowDraft?.(uiState.activeCell, resolveFirstEditableColIndex(args.visibleColumns, args.readOnly)))
        ) {
          event.preventDefault();
        }
        return;
      }
      event.preventDefault();
      moveActiveCell(0, event.shiftKey ? -1 : 1, false);
      return;
    }
    if (event.key === 'Escape') {
      // 追加(1.10.0 / 入力行): 編集していない入力行の Escape は下書きを捨てます(利用側には何も届かない)。
      if (uiState.activeCell && args.onEscapeNewRow?.(uiState.activeCell)) {
        event.preventDefault();
        return;
      }
      // 変更(1.0.1 / AP-17): 外す選択があるときだけ既定の動作を止めます(1 セルを選んでいるだけの Escape は、グリッドを入れた
      //   <dialog> などが閉じるのに使えるように)。
      if (isClearableSelection(uiState.selection, uiState.extraSelections)) {
        event.preventDefault();
      }
      dispatch(gridActions.clearSelection());
      return;
    }
    if (
      (event.key === 'Delete' || event.key === 'Backspace') &&
      enableClearOnDelete
    ) {
      event.preventDefault();
      onClearSelection();
      return;
    }
    // グループ行では Enter / Space が開閉トグル。
    if ((event.key === 'Enter' || event.key === ' ') && uiState.activeCell) {
      const groupRow = rowModel.getGroupRow?.(uiState.activeCell.row);
      if (groupRow) {
        event.preventDefault();
        onToggleGroup(groupRow.groupKey);
        return;
      }
      // 追加(dogfood DU-04): 展開トグル列のセルでは Enter / Space が展開行の開閉(▸ を押したのと同じ)。これまではキーボードで
      //   開閉できませんでした。
      if (
        onToggleDetailRow &&
        visibleColumns[uiState.activeCell.col]?.key === DETAIL_TOGGLE_COLUMN_KEY &&
        onToggleDetailRow(uiState.activeCell)
      ) {
        event.preventDefault();
        return;
      }
    }
    if (event.key === 'Enter' || event.key === 'F2') {
      event.preventDefault();
      // 追加(1.18.0 / 画面で書けるメモ): Shift+F2 はメモ(Excel と同じキー)。
      if (
        event.key === 'F2' &&
        event.shiftKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        uiState.activeCell &&
        args.onOpenCellNote?.(uiState.activeCell)
      ) {
        return;
      }
      if (uiState.activeCell) {
        handleCellDoubleClick(uiState.activeCell);
        return;
      }
      // 追加(dogfood DU-16): アクティブセルが無いときの Enter は先頭のセルに止まります(編集は始めない)。
      if (event.key === 'Enter') {
        activateFirstCellIfNone();
      }
      return;
    }
    // 追加(1.0.1 / 2026-11-09 実アプリの総点検 AP-16): グリッドにフォーカスがある間の Space はページをスクロールさせません
    //   (編集できないセル / アクティブセルが無いときに、ブラウザの既定の動作でページが 1 画面ぶん動いていた)。
    if (event.key === ' ' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
    }
    // 印字キーは、その文字を初期値にして編集開始(checkbox 列は Space でトグルのみ)。
    if (isPrintableKey(event) && uiState.activeCell) {
      const column = visibleColumns[uiState.activeCell.col];
      // 変更(1.10.0 / 入力行): 入力行では下書きの行(初めてなら createRow で作る。列が編集できなければ作らない)。
      const row = resolveEditRow(
        rowModel,
        uiState.activeCell.row,
        column !== undefined && isColumnEditable(readOnly, column),
      );
      if (!row || !column) {
        return;
      }
      if (
        !isViewCellEditable(
          { readOnly, canEditCell },
          rowModel,
          uiState.activeCell.row,
          uiState.activeCell.col,
          row,
          column,
        )
      ) {
        return;
      }
      if (resolveColumnEditor(column, row)?.type === 'checkbox') {
        event.preventDefault();
        if (event.key === ' ') {
          onToggleCheckboxCell(uiState.activeCell);
        }
        return;
      }
      event.preventDefault();
      setEditorInitialValue(event.key);
      dispatch(gridActions.startEdit(uiState.activeCell));
    }
  };

  return { update, handleKeyDown };
};