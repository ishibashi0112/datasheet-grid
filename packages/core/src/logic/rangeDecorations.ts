// 追加(1.13.0 / 範囲の飾り rangeDecorations): 行のキーと列のキーで渡された範囲を、今の表示の位置の枠(ペインごとの矩形)へ
//   直す純粋な関数です。React 版・Solid 版の飾りの層が同じ計算を使います。
//   - 行はキーで受け、今のビューの行へ直す(絞り込みで消えた行・閉じたグループや木の中の行・読み込んでいない行は描かない)。
//     ラベル行・グループ行・入力行・差分の削除の行(getRow が undefined の行)は対象にしない。
//   - 隣り合うビューの行は 1 つの枠にまとめ、並べ替えで離れたら分ける。列もペインの中で隣り合う列をまとめ、離れたら分ける。
//   - 左右の固定列をまたぐ枠はペインごとに分け、境目には線を引かない(openLeft / openRight)。展開行の帯は避けて分ける。
//   - 描画窓(見えている行 + 先読みの行)の外の行は入れない。窓で切った端は線を引かない(openTop / openBottom)。
//   - 名札は最初の枠(窓で上を切られていない最初の枠)にだけ出す。上の線にまたがせ、上の行の文字を隠さない側
//     (左の列が数値 = 右寄せなら左、両端が文字なら右)へ寄せる。一番上の行では枠の内側。
import type { GridRangeDecoration, GridRowKey, RowModel } from '../model/gridTypes.unbound';
import type { ColumnPane, GridPaneLayout } from './geometry';
import { clipRowRangeToWindow, type DetailRowExtra, type RowMetrics } from './verticalGeometry';
import { splitRowBandByDetail } from './detailRow';
import type { PaneRect } from './cellPlacement';

// 型だけの宣言です(ブラウザに process は無く、利用側のバンドラが process.env.NODE_ENV を文字列へ置き換える)。
declare const process: { env: { NODE_ENV?: string } };

export type RangeDecorationLabel = {
  text: string;
  // 追加(1.13.0 の実アプリでの点検 RD1-05 / RD4-05): 名札の文字の色(飾りの labelColor。無ければ color に合わせた白か黒。color も
  //   無ければ undefined = トークン --ssg-range-decoration-contrast)。
  color: string | undefined;
  // 名札を寄せる側(枠の左上の角か右上の角)。
  side: 'left' | 'right';
  // true で枠の内側(一番上の行・見えている所の一番上の行)。
  inside: boolean;
  // 追加(1.13.0 の実アプリでの点検 RD1-01 / RD1-02): 枠の上端から名札までの高さ(px。0 = 枠の上端)。枠が見えている所の上から
  //   続いているとき、見えている所の一番上の行に内側で出す。
  offsetTop: number;
};

export type RangeDecorationFrame = {
  // 描画のキー。同じ飾りの同じ位置づけ(ペイン・何番目の行の塊・何番目の列の塊)の枠は同じキー = 範囲が動くと滑る。
  key: string;
  id: string;
  pane: ColumnPane;
  rect: PaneRect;
  color: string | undefined;
  fill: boolean;
  dashed: boolean;
  openLeft: boolean;
  openRight: boolean;
  openTop: boolean;
  openBottom: boolean;
  label: RangeDecorationLabel | null;
};

// 名札の置き方(ユーザー判断 B。'side' = 上の線の上の空いている側 / 'corner' = いつも右上の角)。
export type RangeDecorationLabelPlacement = 'side' | 'corner';

export type RangeDecorationFrameInputs<T> = {
  paneLayout: GridPaneLayout<T>;
  rowModel: RowModel<T>;
  windowFirstRow: number;
  windowLastRow: number;
  rowMetrics: RowMetrics;
  detailActive: boolean;
  detailExtras: readonly DetailRowExtra[];
  labelPlacement?: RangeDecorationLabelPlacement | undefined;
  // 追加(1.13.0 の実アプリでの点検 RD1-01 / RD1-02): 見えている所の一番上の行(列見出しのすぐ下で上が切られていない最初の行)と、
  //   その行の上端が列見出しに近い(上の線にまたがせた名札が列見出しの裏に入る)か。無ければ描画窓の最初の行(先読みの行を含む)。
  //   名札は見えている所の最初の枠に出す(描画窓の先読みの行 = 画面の外や列見出しの裏の枠に出て、見えている枠に名札が無かった)。
  visibleFirstRow?: number | undefined;
  visibleFirstRowTight?: boolean | undefined;
};

// 追加(1.13.0 の実アプリでの点検 RD1-05 / RD4-05): 飾りの color の地に読める名札の文字の色(白か濃い紺)。#rgb / #rrggbb /
//   rgb() のときは明るさ(WCAG の相対輝度)で、白とのコントラストが濃い紺より低ければ濃い紺。ほかの書き方(名前・hsl()・
//   var() など)は分からないので白(テーマのトークンはダークで濃い紺になり、利用側の濃い色に乗ると読めなかった)。
const DARK_LABEL_TEXT = '#0b1220';
const LIGHT_LABEL_TEXT = '#ffffff';
const parseRgb = (color: string): [number, number, number] | null => {
  const text = color.trim().toLowerCase();
  const hex = /^#([0-9a-f]{3,8})$/.exec(text)?.[1];
  if (hex !== undefined) {
    if (hex.length === 3 || hex.length === 4) {
      return [0, 1, 2].map((index) => parseInt(hex[index]! + hex[index]!, 16)) as [number, number, number];
    }
    if (hex.length === 6 || hex.length === 8) {
      return [0, 2, 4].map((index) => parseInt(hex.slice(index, index + 2), 16)) as [number, number, number];
    }
    return null;
  }
  const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(text);
  return rgb ? [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])] : null;
};
const channelLuminance = (value: number): number => {
  const c = Math.min(255, Math.max(0, value)) / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
export const resolveLabelTextColor = (color: string): string => {
  const rgb = parseRgb(color);
  if (rgb === null) {
    return LIGHT_LABEL_TEXT;
  }
  const luminance = 0.2126 * channelLuminance(rgb[0]) + 0.7152 * channelLuminance(rgb[1]) + 0.0722 * channelLuminance(rgb[2]);
  // 白とのコントラスト = 1.05 / (L + 0.05)、濃い紺(相対輝度 約 0.0062)とは (L + 0.05) / 0.0562。
  return 1.05 / (luminance + 0.05) >= (luminance + 0.05) / 0.0562 ? LIGHT_LABEL_TEXT : DARK_LABEL_TEXT;
};

// 名札が枠の上の線から上へはみ出す高さ(styles.css の .ssg-range-decoration-label の top と同じ)。
const LABEL_RISE_PX = 10;

// 追加(1.13.0 の実アプリでの点検 RD1-01 / RD1-02): 見えている所の一番上の行(論理のスクロール位置 = 本体の内容の y で、上が
//   切られていない最初の行)と、その行の上端が列見出しに近いか。
export const resolveRangeDecorationVisibleTop = (
  rowMetrics: RowMetrics,
  logicalScrollTop: number,
): { row: number; tight: boolean } => {
  if (rowMetrics.rowCount <= 0) {
    return { row: 0, tight: false };
  }
  const y = Math.max(0, logicalScrollTop);
  let row = rowMetrics.rowAtContentY(y);
  // 0.5px より上が切られている行は飛ばす(小数のスクロール位置の丸め)。
  if (rowMetrics.rowTop(row) < y - 0.5 && row < rowMetrics.rowCount - 1) {
    row += 1;
  }
  return { row, tight: row > 0 && rowMetrics.rowTop(row) - y < LABEL_RISE_PX };
};

// ── 行のキー → ビューの行 ──────────────────────────────────────────────────────────

// 飾りの行のキーをビューの行へ直す索引。行モデルが変わるまでは前の位置を使い(位置の行のキーが同じか確かめる)、
//   見つからないキーがあれば表を 1 回だけ通して全部のキーを覚えます(キーごとに表を走ると、数百の飾り × 10 万行で遅いため)。
//   通した後に見つからないキーは「今の表示に無い」です。
export type RangeDecorationRowIndex = {
  resolve: <T>(rowModel: RowModel<T>, rowKey: GridRowKey) => number;
};

const isDecoratableRow = <T,>(rowModel: RowModel<T>, index: number): boolean =>
  rowModel.getRow(index) != null &&
  rowModel.getGroupRow?.(index) === undefined &&
  rowModel.getLabelRow?.(index) === undefined &&
  rowModel.newRow?.index !== index;

export const createRangeDecorationRowIndex = (): RangeDecorationRowIndex => {
  let model: RowModel<unknown> | null = null;
  let positions = new Map<GridRowKey, number>();
  let scanned = false;
  return {
    resolve: <T,>(rowModel: RowModel<T>, rowKey: GridRowKey): number => {
      if ((rowModel as RowModel<unknown>) !== model) {
        model = rowModel as RowModel<unknown>;
        scanned = false;
      }
      const rowCount = rowModel.getRowCount();
      const cached = positions.get(rowKey);
      if (
        cached !== undefined &&
        cached >= 0 &&
        cached < rowCount &&
        isDecoratableRow(rowModel, cached) &&
        rowModel.getRowKey(cached) === rowKey
      ) {
        return cached;
      }
      if (scanned) {
        return -1;
      }
      positions = new Map();
      for (let index = 0; index < rowCount; index += 1) {
        if (isDecoratableRow(rowModel, index)) {
          positions.set(rowModel.getRowKey(index), index);
        }
      }
      scanned = true;
      return positions.get(rowKey) ?? -1;
    },
  };
};

// ── 塊にまとめる ──────────────────────────────────────────────────────────────────

// 昇順に並べた番号を、続いた番号の塊 [start, end] にまとめます。
export const groupConsecutive = (sorted: readonly number[]): Array<{ start: number; end: number }> => {
  const runs: Array<{ start: number; end: number }> = [];
  for (const value of sorted) {
    const last = runs[runs.length - 1];
    if (last && value === last.end + 1) {
      last.end = value;
    } else if (!last || value > last.end) {
      runs.push({ start: value, end: value });
    }
  }
  return runs;
};

type PaneColumnRun = {
  start: number;
  end: number;
  // ペインの最初 / 最後の列を含むか(ペインの境目の線を引かない判定)。
  atPaneStart: boolean;
  atPaneEnd: boolean;
  // 塊の左端と右端の列が右寄せか(名札の寄せる側)。
  firstRightAligned: boolean;
  lastRightAligned: boolean;
};

const PANES: readonly ColumnPane[] = ['left', 'center', 'right'];

// 列のキーの集まり → ペインごとの、隣り合う列の塊(ペインの中の並び)。
const resolvePaneColumnRuns = <T,>(
  paneLayout: GridPaneLayout<T>,
  columnKeys: ReadonlySet<string>,
): Record<ColumnPane, PaneColumnRun[]> => {
  const runs: Record<ColumnPane, PaneColumnRun[]> = { left: [], center: [], right: [] };
  for (const pane of PANES) {
    const entries = paneLayout[pane].entries;
    let current: PaneColumnRun | null = null;
    entries.forEach((entry, position) => {
      if (!columnKeys.has(entry.column.key)) {
        current = null;
        return;
      }
      const rightAligned = entry.column.align === 'right';
      if (current) {
        current.end = entry.paneLocalEnd;
        current.atPaneEnd = position === entries.length - 1;
        current.lastRightAligned = rightAligned;
        return;
      }
      current = {
        start: entry.paneLocalStart,
        end: entry.paneLocalEnd,
        atPaneStart: position === 0,
        atPaneEnd: position === entries.length - 1,
        firstRightAligned: rightAligned,
        lastRightAligned: rightAligned,
      };
      runs[pane].push(current);
    });
  }
  return runs;
};

// ── 枠 ────────────────────────────────────────────────────────────────────────────

const resolveLabelSide = (
  first: PaneColumnRun,
  last: PaneColumnRun,
  placement: RangeDecorationLabelPlacement,
): 'left' | 'right' => {
  if (placement === 'corner') {
    return 'right';
  }
  // 左端の列が数値(右寄せ)なら上の行の左は空いている。両端が文字(左寄せ)なら右が空いている。ほかは左。
  if (first.firstRightAligned) {
    return 'left';
  }
  return last.lastRightAligned ? 'left' : 'right';
};

// 飾りの行のキー → ビューの行の塊(昇順)。
const resolveDecorationRowRuns = <T,>(
  decoration: GridRangeDecoration,
  rowModel: RowModel<T>,
  rowIndex: RangeDecorationRowIndex,
): Array<{ start: number; end: number }> => {
  const viewRows: number[] = [];
  for (const rowKey of decoration.rowKeys) {
    const index = rowIndex.resolve(rowModel, rowKey);
    if (index >= 0) {
      viewRows.push(index);
    }
  }
  viewRows.sort((a, b) => a - b);
  return groupConsecutive(viewRows);
};

// 追加(1.13.0 のレビュー DA-2): 飾りごとの行の塊の控え(飾りの並びと行モデルが同じ間)。スクロールで描画窓が動くたびに
//   すべての行のキーを引き直して並べ替えていた(10 万キーの飾りで 1 回 9〜29ms)。窓で切るのは毎回。
export type RangeDecorationRowRunsCache = {
  get: <T>(
    decorations: readonly GridRangeDecoration[],
    rowModel: RowModel<T>,
    position: number,
    compute: () => Array<{ start: number; end: number }>,
  ) => Array<{ start: number; end: number }>;
};

export const createRangeDecorationRowRunsCache = (): RangeDecorationRowRunsCache => {
  let decorationsOf: readonly GridRangeDecoration[] | null = null;
  let modelOf: RowModel<unknown> | null = null;
  let runs: Array<Array<{ start: number; end: number }> | undefined> = [];
  return {
    get: (decorations, rowModel, position, compute) => {
      if (decorations !== decorationsOf || (rowModel as RowModel<unknown>) !== modelOf) {
        decorationsOf = decorations;
        modelOf = rowModel as RowModel<unknown>;
        runs = [];
      }
      return (runs[position] ??= compute());
    },
  };
};

// 飾りの並び → ペインごとの枠の並び(描画窓の中だけ)。
export const resolveRangeDecorationFrames = <T,>(
  decorations: readonly GridRangeDecoration[],
  inputs: RangeDecorationFrameInputs<T>,
  rowIndex: RangeDecorationRowIndex,
  rowRunsCache?: RangeDecorationRowRunsCache,
): Record<ColumnPane, RangeDecorationFrame[]> => {
  const frames: Record<ColumnPane, RangeDecorationFrame[]> = { left: [], center: [], right: [] };
  const { paneLayout, rowModel, windowFirstRow, windowLastRow, rowMetrics } = inputs;
  if (windowLastRow < windowFirstRow) {
    return frames;
  }
  const placement = inputs.labelPlacement ?? 'side';
  const visibleFirstRow = inputs.visibleFirstRow;
  // 変更(1.13.0 のレビュー DA-1): 同じ id の 2 つ目以降の飾りは、描画のキーに並びの位置を足します(同じキーの枠が 2 つでき、
  //   React 版で古い枠が残っていた)。
  const seenIds = new Set<string>();
  decorations.forEach((decoration, position) => {
    if (decoration.rowKeys.length === 0 || decoration.columnKeys.length === 0) {
      return;
    }
    const keyPrefix = seenIds.has(decoration.id) ? `${decoration.id}\u001f#${position}` : decoration.id;
    seenIds.add(decoration.id);
    const columnRuns = resolvePaneColumnRuns(paneLayout, new Set(decoration.columnKeys));
    const paneRuns = PANES.map((pane) => ({ pane, runs: columnRuns[pane] })).filter((entry) => entry.runs.length > 0);
    if (paneRuns.length === 0) {
      return;
    }
    const compute = () => resolveDecorationRowRuns(decoration, rowModel, rowIndex);
    const rowRuns = rowRunsCache ? rowRunsCache.get(decorations, rowModel, position, compute) : compute();
    if (rowRuns.length === 0) {
      return;
    }
    // 列の塊の左端と右端(名札の寄せる側を決める)。
    const firstColumnRun = paneRuns[0]!.runs[0]!;
    const lastPaneRuns = paneRuns[paneRuns.length - 1]!.runs;
    const lastColumnRun = lastPaneRuns[lastPaneRuns.length - 1]!;
    const side = resolveLabelSide(firstColumnRun, lastColumnRun, placement);
    let labelPlaced = decoration.label === undefined || decoration.label === '';
    const color = decoration.color === '' ? undefined : decoration.color;
    const labelColor =
      decoration.labelColor !== undefined && decoration.labelColor !== ''
        ? decoration.labelColor
        : color === undefined
          ? undefined
          : resolveLabelTextColor(color);
    rowRuns.forEach((rowRun, rowRunIndex) => {
      const clipped = clipRowRangeToWindow(rowRun.start, rowRun.end, windowFirstRow, windowLastRow);
      if (!clipped) {
        return;
      }
      const openTop = clipped.start > rowRun.start;
      const openBottom = clipped.end < rowRun.end;
      const bands = inputs.detailActive
        ? splitRowBandByDetail(clipped.start, clipped.end, rowMetrics, inputs.detailExtras)
        : [{ top: rowMetrics.rowTop(clipped.start), height: rowMetrics.rowsHeight(clipped.start, clipped.end) }];
      // 名札: 窓で上を切られていない最初の塊の、寄せる側の端の枠。
      //   変更(1.13.0 の実アプリでの点検 RD1-01 / RD1-02): 見えている所の一番上の行が分かるときは、見えている所で最初の塊に
      //   出します。その行から始まる塊(上端が列見出しに近い)と、見えている所の上から続く塊は、見えている一番上の行に内側で。
      let labelHere = false;
      let inside = clipped.start === 0;
      let offsetTop = 0;
      if (!labelPlaced && visibleFirstRow === undefined) {
        labelHere = !openTop;
      } else if (!labelPlaced && visibleFirstRow !== undefined && rowRun.end >= visibleFirstRow) {
        if (rowRun.start >= visibleFirstRow) {
          labelHere = !openTop;
          inside = inside || (rowRun.start === visibleFirstRow && inputs.visibleFirstRowTight === true);
        } else if (!inputs.detailActive && visibleFirstRow >= clipped.start && visibleFirstRow <= clipped.end) {
          labelHere = true;
          inside = true;
          offsetTop = rowMetrics.rowTop(visibleFirstRow) - rowMetrics.rowTop(clipped.start);
        }
      }
      if (labelHere) {
        labelPlaced = true;
      }
      const hostPane = side === 'left' ? paneRuns[0]!.pane : paneRuns[paneRuns.length - 1]!.pane;
      paneRuns.forEach(({ pane, runs }, paneOrder) => {
        const previousPane = paneOrder > 0 ? paneRuns[paneOrder - 1]! : null;
        const nextPane = paneOrder < paneRuns.length - 1 ? paneRuns[paneOrder + 1]! : null;
        runs.forEach((run, runOrder) => {
          // 隣のペインの塊とつながっている(このペインの端の列と隣のペインの端の列)なら境目の線を引かない。
          const openLeft =
            runOrder === 0 &&
            run.atPaneStart &&
            previousPane !== null &&
            PANES.indexOf(previousPane.pane) === PANES.indexOf(pane) - 1 &&
            previousPane.runs[previousPane.runs.length - 1]!.atPaneEnd;
          const openRight =
            runOrder === runs.length - 1 &&
            run.atPaneEnd &&
            nextPane !== null &&
            PANES.indexOf(nextPane.pane) === PANES.indexOf(pane) + 1 &&
            nextPane.runs[0]!.atPaneStart;
          const isLabelHost =
            labelHere &&
            pane === hostPane &&
            (side === 'left' ? runOrder === 0 : runOrder === runs.length - 1);
          bands.forEach((band, bandIndex) => {
            frames[pane].push({
              key: `${keyPrefix}\u001f${pane}\u001f${rowRunIndex}\u001f${runOrder}\u001f${bandIndex}`,
              id: decoration.id,
              pane,
              rect: { left: run.start, top: band.top, width: run.end - run.start, height: band.height },
              color,
              fill: decoration.fill === true,
              dashed: decoration.lineStyle === 'dashed',
              openLeft,
              openRight,
              openTop: openTop && bandIndex === 0,
              openBottom: openBottom && bandIndex === bands.length - 1,
              label:
                isLabelHost && bandIndex === 0
                  ? { text: decoration.label ?? '', color: labelColor, side, inside, offsetTop }
                  : null,
            });
          });
        });
      });
    });
  });
  return frames;
};

// ── 中身で比べる ──────────────────────────────────────────────────────────────────

const sameKeys = <K,>(a: readonly K[], b: readonly K[]): boolean => {
  if (a === b) {
    return true;
  }
  if (a.length !== b.length) {
    return false;
  }
  for (let index = 0; index < a.length; index += 1) {
    if (!Object.is(a[index], b[index])) {
      return false;
    }
  }
  return true;
};

// 2 つの飾りの並びが同じ中身か(描くたびに配列を作り直す利用側でも、中身が同じなら前の結果を使い回すため)。
export const isSameRangeDecorations = (
  a: readonly GridRangeDecoration[] | undefined,
  b: readonly GridRangeDecoration[] | undefined,
): boolean => {
  if (a === b) {
    return true;
  }
  if (!a || !b || a.length !== b.length) {
    return false;
  }
  for (let index = 0; index < a.length; index += 1) {
    const x = a[index]!;
    const y = b[index]!;
    if (x === y) {
      continue;
    }
    if (
      x.id !== y.id ||
      x.color !== y.color ||
      x.label !== y.label ||
      x.labelColor !== y.labelColor ||
      (x.fill === true) !== (y.fill === true) ||
      (x.lineStyle ?? 'solid') !== (y.lineStyle ?? 'solid') ||
      !sameKeys(x.rowKeys, y.rowKeys) ||
      !sameKeys(x.columnKeys, y.columnKeys)
    ) {
      return false;
    }
  }
  return true;
};

// 中身が同じなら前の配列を返す(描くたびに作り直す利用側でも、下流のメモが前の結果を使う)。
export const createRangeDecorationsMemo = (): ((
  next: readonly GridRangeDecoration[] | undefined,
) => readonly GridRangeDecoration[]) => {
  let previous: readonly GridRangeDecoration[] = [];
  return (next) => {
    const value = next ?? [];
    if (!isSameRangeDecorations(previous, value)) {
      previous = value;
    }
    return previous;
  };
};

// 飾りが多すぎる(開発時の警告の目安)。
export const RANGE_DECORATIONS_WARN_COUNT = 1000;

// 範囲の中のセルの説明(読み上げ)に足す名札(アクティブセルの説明に足す。セルごとに描き直さないため)。表示の順。
export const resolveRangeDecorationLabelsAt = (
  decorations: readonly GridRangeDecoration[],
  rowKey: GridRowKey | undefined,
  columnKey: string | undefined,
): string[] => {
  if (rowKey === undefined || columnKey === undefined) {
    return [];
  }
  const labels: string[] = [];
  for (const decoration of decorations) {
    if (
      decoration.label !== undefined &&
      decoration.label !== '' &&
      decoration.columnKeys.includes(columnKey) &&
      decoration.rowKeys.includes(rowKey)
    ) {
      labels.push(decoration.label);
    }
  }
  return labels;
};

// 追加: 飾りの層が使う 3 つ(中身で比べた飾り・行のキーの索引・枠)を 1 つにまとめた入れ物(React 版・Solid 版のシェルが
//   グリッドごとに 1 つ作る)。
export type RangeDecorationResolver = {
  // 描くたびに作り直された配列でも、中身が同じなら前と同じ参照を返す(枠の計算と描き直しを省く)。
  normalize: (next: readonly GridRangeDecoration[] | undefined) => readonly GridRangeDecoration[];
  resolveFrames: <T>(
    decorations: readonly GridRangeDecoration[],
    inputs: RangeDecorationFrameInputs<T>,
  ) => Record<ColumnPane, RangeDecorationFrame[]>;
  // アクティブセルの読み上げの説明に足す名札(無ければ undefined)。
  describeCell: (
    decorations: readonly GridRangeDecoration[],
    rowKey: GridRowKey | undefined,
    columnKey: string | undefined,
  ) => string | undefined;
  warnCount: number;
  // 追加(1.13.0 の実アプリでの点検 RD1-01): 見えている所の一番上の行(シェルが枠の入力の visibleFirstRow に渡す)。
  resolveVisibleTop: (rowMetrics: RowMetrics, logicalScrollTop: number) => { row: number; tight: boolean };
  // 追加(1.13.0 のレビュー DA-6): rowKeyGetter が無いときの開発時の警告の文(シェルがグリッドごとに 1 回出す)。
  withoutRowKeysWarning: string;
};

const RANGE_DECORATIONS_WITHOUT_ROW_KEYS_WARNING =
  '[SpreadsheetGrid] rangeDecorations の rowKeys は rowKeyGetter の行のキーです。rowKeyGetter が無いので行の位置(rows の何番目か)と' +
  '比べます(並べ替えや絞り込みの後は別の行に付きます)。rowKeyGetter を渡してください。\n' +
  '[SpreadsheetGrid] rangeDecorations rowKeys are the row keys from rowKeyGetter. Without rowKeyGetter they are compared with the row ' +
  'positions in rows (so they land on other rows after sorting or filtering). Pass rowKeyGetter.';

// 追加(1.13.0 のレビュー DA-1): 同じ id の飾りがあるとき(開発時だけ・グリッドごとに 1 回)。
const findDuplicateDecorationId = (decorations: readonly GridRangeDecoration[]): string | undefined => {
  const seen = new Set<string>();
  for (const decoration of decorations) {
    if (seen.has(decoration.id)) {
      return decoration.id;
    }
    seen.add(decoration.id);
  }
  return undefined;
};

const warnDuplicateDecorationId = (id: string): void => {
  console.warn(
    `[spreadsheet-grid] rangeDecorations: id '${id}' の飾りが 2 つ以上あります。id は飾りごとに違う値にしてください` +
      '(範囲が動いたときに枠が滑らず、作り直しになります)。\n' +
      `[spreadsheet-grid] rangeDecorations: more than one decoration has the id '${id}'. Give each decoration its own id ` +
      '(otherwise frames are re-created instead of sliding when a range moves).',
  );
};

export const createRangeDecorationResolver = (): RangeDecorationResolver => {
  const rowIndex = createRangeDecorationRowIndex();
  const rowRunsCache = createRangeDecorationRowRunsCache();
  const memo = createRangeDecorationsMemo();
  let checked: readonly GridRangeDecoration[] | null = null;
  let warnedDuplicateId = false;
  return {
    normalize: (next) => {
      const value = memo(next);
      if (process.env.NODE_ENV !== 'production' && !warnedDuplicateId && value !== checked) {
        checked = value;
        const duplicate = findDuplicateDecorationId(value);
        if (duplicate !== undefined) {
          warnedDuplicateId = true;
          warnDuplicateDecorationId(duplicate);
        }
      }
      return value;
    },
    resolveFrames: (decorations, inputs) => resolveRangeDecorationFrames(decorations, inputs, rowIndex, rowRunsCache),
    describeCell: (decorations, rowKey, columnKey) => {
      const labels = resolveRangeDecorationLabelsAt(decorations, rowKey, columnKey);
      return labels.length === 0 ? undefined : labels.join('\n');
    },
    warnCount: RANGE_DECORATIONS_WARN_COUNT,
    resolveVisibleTop: resolveRangeDecorationVisibleTop,
    withoutRowKeysWarning: RANGE_DECORATIONS_WITHOUT_ROW_KEYS_WARNING,
  };
};