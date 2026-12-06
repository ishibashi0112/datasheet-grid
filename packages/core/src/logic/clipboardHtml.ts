// 追加(1.12.0 / 書式つきコピー): copyFormat="rich" のときにクリップボードへ text/plain と一緒に書く text/html の表です(機能
//   richCopy の部品。React 版・Solid 版で共通)。Excel・Google スプレッドシート・Word・メールに貼ると、罫線・寄せ・色の付いた
//   表になります(貼り戻しは今までどおり text/plain の TSV を読む)。
//   - 行と列は文字のコピーと同じ(合成列なし・isRowExportable・子を持つ行の集計)。セルの文字は画面と同じ文字(valueFormatter /
//     エディタの種類で決まる文字。logic/cellText)で、renderCell の列も文字。データバーは文字だけ(帯は描かない)。
//   - 見た目はグリッドに近く(ユーザー判断 D): すべてのセルに罫線・見出しは太字で地の色・寄せは列の align(見出しは
//     headerAlign)。色はカラースケールの背景と状態チップの色だけで、背景と文字の色の両方を書く(表の地と文字の色は書かない =
//     貼り付け先の既定のまま)。文字の列は Excel が数や日付に読み替えないよう mso-number-format:"\@"。
//   - 色はコピーした時点の計算した値(#rrggbb。メールの多くは color-mix() も var() も読めない)。表がダークのときもライトの色で
//     書く(ユーザー判断 E。貼り付け先の多くは白い地)。
import type { CellStyleContext, GridColumn } from '../model/gridTypes.unbound';
import { formatCellText } from './cellText';
import { resolveColumnEditor } from './columnEditor';
import {
  resolveChipSpec,
  resolveChipTone,
  resolveColorScaleBackground,
  type ConditionalFormatStatsMap,
} from './conditionalFormat';
import { getCellValue } from '../utils/permissions';
import { formatTotalRowCellText } from './totalRow';
import { isMultiSelectCell } from './multiSelect';
import {
  clipboardHeaderTitle,
  copyTextViaExecCommand,
  writeTextToClipboard,
  type ClipboardHeaderLayout,
} from '../utils/clipboard';

// 色を決める口(CSS の色 → '#rrggbb'。決められないときは null = その色を書かない)。
export type ClipboardHtmlColors = {
  background: (css: string) => string | null;
  text: (css: string) => string | null;
};

export type ClipboardHtmlRow<T> = {
  row: T;
  viewIndex: number;
  // 子を持つ行の集計(ツリーデータ。集計のある列は集計値を書き、条件付き書式は付けない = 画面と同じ)。
  aggregates?: Record<string, unknown> | undefined;
};

export type ClipboardHtmlInput<T> = {
  columns: readonly GridColumn<T>[];
  rows: readonly ClipboardHtmlRow<T>[];
  // 見出し(copyHeaders のときだけ。切り取りには付けない)。
  header?: ClipboardHeaderLayout | null | undefined;
  // 列のグループの名前の寄せ(グループの headerAlign。省略は左)。
  groupAlign?: ((groupKey: string) => 'left' | 'center' | 'right' | undefined) | undefined;
  // 条件付き書式の機能があるときだけ(無い構成では画面も素の表示なので色を書かない)。
  conditionalFormat?:
    | {
        stats: ConditionalFormatStatsMap;
        // チップの関数に渡す文脈(画面のセルと同じ形)。
        chipContext: (entry: ClipboardHtmlRow<T>, column: GridColumn<T>, value: unknown) => CellStyleContext<T>;
      }
    | undefined;
  // 複数選択の値をつなぐ区切り(localeText の multiSelectSeparator)。
  separator?: string | undefined;
  // 追加(1.16.0 / セルの結合): rows / columns の番号の結合(コピーする範囲で切ったもの)。結合の左上のセルは
  //   rowspan / colspan を書き、結合に隠れたセルは書かない。値と見た目は左上のセル(画面と同じ)。
  spans?: ((rowIndex: number, colIndex: number) => ClipboardHtmlSpan) | undefined;
  colors: ClipboardHtmlColors;
};

export type ClipboardHtmlSpan = { rowSpan: number; colSpan: number } | 'covered' | null;

const escapeHtml = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// セルの中の改行は同じセルの中の改行(Excel は <br> で行を分けるので mso-data-placement を付ける)。
const cellHtml = (text: string): string =>
  escapeHtml(text).replace(/\r\n?|\n/g, '<br style="mso-data-placement:same-cell">');

// 数・日付・時刻・日時・チェックボックス以外の列の文字は「文字列」の書式(Excel が「00123」「1-2」を数や日付に変えない)。
const NON_TEXT_EDITORS = /* @__PURE__ */ new Set(['number', 'date', 'time', 'datetime', 'checkbox']);
const isTextCell = <T,>(column: GridColumn<T>, row: T | undefined, value: unknown): boolean =>
  value != null &&
  typeof value !== 'number' &&
  typeof value !== 'boolean' &&
  !(value instanceof Date) &&
  !NON_TEXT_EDITORS.has(resolveColumnEditor(column, row)?.type ?? '');

const PAD = 'padding:4px 8px;';

// 画面で自分の見た目を描くセル(チェックボックスのトグル・複数選択のチップ)。
const hasOwnCellLook = <T,>(column: GridColumn<T>, row: T | undefined): boolean =>
  resolveColumnEditor(column, row)?.type === 'checkbox' || (column.valueFormatter === undefined && isMultiSelectCell(column, row));

export const buildClipboardHtml = <T,>(input: ClipboardHtmlInput<T>): string => {
  const { columns, rows, header, groupAlign, conditionalFormat, separator, spans, colors } = input;
  const border = colors.background('var(--ssg-panel-border)');
  const borderStyle = border ? `border:1px solid ${border};` : 'border:1px solid;';
  const headBg = colors.background('var(--ssg-header-bg)');
  const headText = colors.text('var(--ssg-header-text)');
  const cellText = colors.text('var(--ssg-cell-text)');
  // 見出しの名前も「文字列」の書式(「2024」「4-6」の名前を数や日付に変えない。1.12.0 のレビュー)。
  const thStyle = (align: string, extra = ''): string =>
    `${PAD}${borderStyle}${headBg ? `background:${headBg};` : ''}${headText ? `color:${headText};` : ''}font-weight:bold;text-align:${align};white-space:nowrap;mso-number-format:"\\@";${extra}`;
  // style の値は自分で作った文字だけ(色は #rrggbb)なので、属性は ' で囲み、mso-number-format の " をそのまま書きます。
  const th = (attrs: string, style: string, text: string) => `<th${attrs} style='${style}'>${cellHtml(text)}</th>`;
  const out: string[] = ["<table style='border-collapse:collapse;font-size:13px'>"];

  if (header) {
    const levels = header.groupRows.length;
    // 列の名前のセルは、祖先のグループの数の段から下の段まで伸ばす(グループに入らない列は一番上から。画面と同じ)。
    for (let level = 0; level < levels; level += 1) {
      const starts = new Map((header.groupRows[level] ?? []).map((cell) => [cell.start, cell]));
      const cells: string[] = [];
      for (let index = 0; index < columns.length; index += 1) {
        const group = starts.get(index);
        if (group) {
          cells.push(th(group.span > 1 ? ` colspan="${group.span}"` : '', thStyle(groupAlign?.(group.key) ?? 'left'), group.title));
          index += group.span - 1;
          continue;
        }
        const column = columns[index];
        if (column && header.depths[index] === level) {
          const span = levels - level + 1;
          cells.push(
            th(span > 1 ? ` rowspan="${span}"` : '', thStyle(column.headerAlign ?? column.align ?? 'left', 'vertical-align:bottom;'), clipboardHeaderTitle(column)),
          );
        }
      }
      out.push(`<tr>${cells.join('')}</tr>`);
    }
    const titles: string[] = [];
    columns.forEach((column, index) => {
      if (header.depths[index] === levels) {
        titles.push(th('', thStyle(column.headerAlign ?? column.align ?? 'left'), clipboardHeaderTitle(column)));
      }
    });
    if (titles.length > 0) {
      out.push(`<tr>${titles.join('')}</tr>`);
    }
  }

  rows.forEach((entry, rowIndex) => {
    const { row, aggregates } = entry;
    const cells: string[] = [];
    columns.forEach((column, colIndex) => {
      const span = spans ? spans(rowIndex, colIndex) : null;
      if (span === 'covered') {
        return;
      }
      const isAggregate = aggregates !== undefined && Object.prototype.hasOwnProperty.call(aggregates, column.key);
      const value = isAggregate ? aggregates[column.key] : getCellValue(row, column);
      // 子を持つ行の集計のセルは画面と同じ書式(合計行・グループ行と同じ。件数は列の valueFormatter を通さない)。
      let text = String(
        isAggregate
          ? formatTotalRowCellText(column, { value, kind: typeof column.aggFunc === 'string' ? column.aggFunc : 'custom' })
          : formatCellText(column, value, row, separator),
      );
      let style = `${PAD}${borderStyle}text-align:${column.align ?? 'left'};`;
      let background: string | null = null;
      let color: string | null = null;
      const format = conditionalFormat && !isAggregate ? column.conditionalFormat : undefined;
      // 状態チップは画面でチップを描くセルだけ(renderCell の列・チェックボックス・複数選択のセルは画面もチップを描かない)。
      if (format?.chips && column.renderCell === undefined && !hasOwnCellLook(column, row)) {
        const spec = resolveChipSpec(format.chips, conditionalFormat!.chipContext(entry, column, value));
        if (spec) {
          if (spec.label !== undefined) {
            text = String(spec.label);
          }
          if (spec.color) {
            // 画面のチップは 14% を透明と混ぜた地(ライトの白い地の上と同じ色)。
            background = colors.background(`color-mix(in srgb, ${spec.color} 14%, var(--ssg-cell-bg))`);
            color = colors.text(spec.color);
          } else {
            const tone = resolveChipTone(spec);
            background = colors.background(`var(--ssg-cf-${tone}-bg)`);
            color = colors.text(`var(--ssg-cf-${tone})`);
          }
        }
      }
      if (background === null && format?.colorScale) {
        const scale = resolveColorScaleBackground(format.colorScale, value, conditionalFormat!.stats.get(column.key));
        if (scale !== null) {
          background = colors.background(scale);
          color = cellText;
        }
      }
      if (background !== null) {
        style += `background:${background};${color ? `color:${color};` : ''}`;
      }
      if (isTextCell(column, row, value)) {
        style += 'mso-number-format:"\\@";';
      }
      // 結合は上にそろえる(画面と同じ。貼り付け先の既定は上下の中央のことが多い)。
      let spanAttrs = '';
      if (span) {
        if (span.rowSpan > 1) {
          spanAttrs += ` rowspan="${span.rowSpan}"`;
          style += 'vertical-align:top;';
        }
        if (span.colSpan > 1) {
          spanAttrs += ` colspan="${span.colSpan}"`;
        }
      }
      cells.push(`<td${spanAttrs} style='${style}'>${cellHtml(text)}</td>`);
    });
    out.push(`<tr>${cells.join('')}</tr>`);
  });
  out.push('</table>');
  return out.join('');
};

// ── 色 ──────────────────────────────────────────────

// 追加(1.12.0): 書式つきのコピーで使うトークンのライトの既定値(style.css のトークン定義の既定のブロックと同じ。
//   clipboardHtml.test.ts が style.css と比べる)。表がダークのとき(セルの地が暗いとき)はこの値で色を決めます。
export const LIGHT_COPY_TOKENS: Readonly<Record<string, string>> = {
  '--ssg-cell-bg': '#ffffff',
  '--ssg-cell-text': '#0f172a',
  '--ssg-header-bg': '#f8fafc',
  '--ssg-header-text': '#334155',
  '--ssg-panel-border': '#cbd5e1',
  '--ssg-cf-seq-min': '#eaf2fd',
  '--ssg-cf-seq-max': '#7fb0ee',
  '--ssg-cf-div-negative': '#e34948',
  '--ssg-cf-div-mid': '#f0efec',
  '--ssg-cf-div-positive': '#2a78d6',
  '--ssg-cf-neutral': '#475569',
  '--ssg-cf-neutral-bg': '#e2e8f0',
  '--ssg-cf-info': '#1d4ed8',
  '--ssg-cf-info-bg': '#dbeafe',
  '--ssg-cf-good': '#14703a',
  '--ssg-cf-good-bg': '#dcfce7',
  '--ssg-cf-warning': '#a14a0b',
  '--ssg-cf-warning-bg': '#fef3c7',
  '--ssg-cf-critical': '#b91c1c',
  '--ssg-cf-critical-bg': '#fee2e2',
};

type Rgba = [number, number, number, number];

const SRGB_PATTERN = /color\(srgb\s+([-+\d.e]+)\s+([-+\d.e]+)\s+([-+\d.e]+)(?:\s*\/\s*([-+\d.e]+)(%?))?\s*\)/i;
const RGB_PATTERN = /rgba?\(\s*([-+\d.e]+)[\s,]+([-+\d.e]+)[\s,]+([-+\d.e]+)(?:[\s,/]+([-+\d.e]+)(%?))?\s*\)/i;
const HEX_PATTERN = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

const alphaOf = (raw: string | undefined, percent: string | undefined): number =>
  raw === undefined ? 1 : percent === '%' ? Number(raw) / 100 : Number(raw);

// 計算した色(rgb() / rgba() / color(srgb …) / #hex)→ 0〜255 の RGB と 0〜1 の不透明度。読めなければ null。
export const parseComputedColor = (css: string): Rgba | null => {
  const text = css.trim();
  const hex = HEX_PATTERN.exec(text);
  if (hex) {
    const digits = hex[1]!.length === 3 ? [...hex[1]!].map((d) => d + d) : [0, 2, 4].map((i) => hex[1]!.slice(i, i + 2));
    return [...digits.map((d) => parseInt(d, 16)), 1] as Rgba;
  }
  const srgb = SRGB_PATTERN.exec(text);
  if (srgb) {
    return [Number(srgb[1]) * 255, Number(srgb[2]) * 255, Number(srgb[3]) * 255, alphaOf(srgb[4], srgb[5])];
  }
  const rgb = RGB_PATTERN.exec(text);
  if (rgb) {
    return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3]), alphaOf(rgb[4], rgb[5])];
  }
  return null;
};

const channelHex = (value: number): string =>
  Math.round(Math.max(0, Math.min(255, value))).toString(16).padStart(2, '0');

// 透ける色は白い地に重ねた色にします(貼り付け先の多くは白い地。透明は null = 書かない)。
export const toOpaqueHex = (color: Rgba): string | null => {
  const [r, g, b, a] = color;
  if (!(a > 0)) {
    return null;
  }
  const alpha = Math.min(1, a);
  return `#${[r, g, b].map((channel) => channelHex(channel * alpha + 255 * (1 - alpha))).join('')}`;
};

const brightness = ([r, g, b]: Rgba): number => (0.299 * r + 0.587 * g + 0.114 * b) / 255;

export type ClipboardColorResolver = ClipboardHtmlColors & { dispose: () => void };

// 追加(1.12.0): 表の中に見えない要素を置き、CSS の色(var() / color-mix() を含む)を計算した色へ直します。色はどれも
//   color-mix(in srgb, …) を通して sRGB で読みます(oklch などのデザインシステムの色も #rrggbb にできる)。表のセルの地が暗い
//   (ダーク)ときは、見えない要素にライトの既定値(LIGHT_COPY_TOKENS)を書いてから読みます。host が無い(表を外した)ときは
//   ページの直下で、ライトの既定値で読みます。DOM の無い所では #hex だけ読みます。
// 目印の色(ほかの色と取り違えないよう、ふつうは使わない半透明の色)。
const UNRESOLVED_SENTINEL = 'rgba(1, 2, 3, 0.5)';
const isSentinel = ([r, g, b, a]: Rgba): boolean =>
  Math.round(r) === 1 && Math.round(g) === 2 && Math.round(b) === 3 && Math.abs(a - 0.5) < 0.01;

export const createClipboardColorResolver = (host: Element | null): ClipboardColorResolver => {
  const doc = host?.ownerDocument ?? (typeof document === 'undefined' ? null : document);
  const parent = host ?? doc?.body ?? null;
  if (!doc || !parent || typeof getComputedStyle !== 'function') {
    const literal = (css: string) => {
      const parsed = parseComputedColor(css);
      return parsed ? toOpaqueHex(parsed) : null;
    };
    return { background: literal, text: literal, dispose: () => {} };
  }
  // 見えない要素は目印の色の箱の中に置きます。トークンが決まっていない(var() が無効)ときの色は親から受け継いだ色 = 目印の色に
  //   なるので、それを「決められない」とします(表の文字の色をチップの色として書かない。1.12.0 のレビュー)。
  const shell = doc.createElement('span');
  shell.setAttribute('aria-hidden', 'true');
  shell.style.display = 'none';
  shell.style.color = UNRESOLVED_SENTINEL;
  const probe = doc.createElement('span');
  shell.appendChild(probe);
  parent.appendChild(shell);
  const cache = new Map<string, string | null>();
  const read = (css: string): Rgba | null => {
    probe.style.removeProperty('color');
    probe.style.setProperty('color', `color-mix(in srgb, ${css}, ${css})`);
    if (probe.style.getPropertyValue('color') === '') {
      // color-mix() を読めない所(古い jsdom など)は、そのままの色で。
      probe.style.setProperty('color', css);
      if (probe.style.getPropertyValue('color') === '') {
        return null;
      }
    }
    const parsed = parseComputedColor(getComputedStyle(probe).getPropertyValue('color'));
    return parsed !== null && isSentinel(parsed) ? null : parsed;
  };
  const writeLightTokens = () => {
    for (const [name, value] of Object.entries(LIGHT_COPY_TOKENS)) {
      probe.style.setProperty(name, value);
    }
  };
  if (host === null) {
    writeLightTokens();
  } else {
    const surface = read('var(--ssg-cell-bg)');
    if (surface !== null && surface[3] > 0 && brightness(surface) < 0.5) {
      writeLightTokens();
    }
  }
  const resolve = (css: string): string | null => {
    const cached = cache.get(css);
    if (cached !== undefined) {
      return cached;
    }
    const parsed = read(css);
    const hex = parsed ? toOpaqueHex(parsed) : null;
    cache.set(css, hex);
    return hex;
  };
  return {
    background: resolve,
    text: resolve,
    dispose: () => {
      shell.remove();
    },
  };
};

// ── 書き込み ──────────────────────────────────────────

// 追加(1.12.0): text/plain と text/html の両方を書きます。① navigator.clipboard.write + ClipboardItem(Chrome / Edge / Safari /
//   Firefox 127 以上)② 無い・断られたときは execCommand('copy') の copy イベント(utils/clipboard の copyTextViaExecCommand)
//   ③ それも書けなければ文字だけ(writeTextToClipboard。両方だめなら今までと同じ警告)。①②はキーを押したタスクの中で
//   呼ばれる前提です(clipboardController の copySelection は最初の await まで同期)。
export const writeRichToClipboard = async (text: string, html: string): Promise<boolean> => {
  const clipboard = typeof navigator === 'undefined' ? undefined : navigator.clipboard;
  if (clipboard?.write && typeof ClipboardItem === 'function') {
    try {
      await clipboard.write([
        new ClipboardItem({
          'text/plain': new Blob([text], { type: 'text/plain' }),
          'text/html': new Blob([html], { type: 'text/html' }),
        }),
      ]);
      return true;
    } catch {
      // ②へ(フォーカスが無い・権限で断られたなど)。
    }
  }
  if (typeof document !== 'undefined' && copyTextViaExecCommand(text, html)) {
    return true;
  }
  return writeTextToClipboard(text);
};

// 追加(1.12.0): 機能 richCopy の部品(React 版・Solid 版の features/richCopy が渡す)。
export type RichCopyParts = {
  buildClipboardHtml: typeof buildClipboardHtml;
  createClipboardColorResolver: typeof createClipboardColorResolver;
  writeRichToClipboard: typeof writeRichToClipboard;
};