// 追加(1.12.0 / 書式つきのコピー): logic/clipboardHtml のテストです。表の HTML(罫線・寄せ・見出しの段・文字の列の書式・
//   チップとカラースケールの色・集計のセル・エスケープ)、計算した色の読み方、ライトの既定値が style.css と同じこと、
//   色を読む要素(ダークの表ではライトの既定値を書く)、両方の形で書く道(ClipboardItem / copy イベント / 文字だけ)を固定します。
// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import stylesCss from '../../../react/src/styles.css?raw';
import type { GridColumn } from '../model/gridTypes.unbound';
import {
  LIGHT_COPY_TOKENS,
  buildClipboardHtml,
  createClipboardColorResolver,
  parseComputedColor,
  toOpaqueHex,
  writeRichToClipboard,
  type ClipboardHtmlColors,
  type ClipboardHtmlInput,
} from './clipboardHtml';
import { buildClipboardHeaderText, resolveClipboardHeaderLayout } from '../utils/clipboard';
import type { ColumnGroupTree } from './columnGroupCells';
import { buildColumnGroupTree } from './columnGroups';

type Row = { id: number; code: string; name: string; price: number; status: string; yoy: number; note?: string };

// 色は名前のまま返す(# を付けて見分ける)。
const colors: ClipboardHtmlColors = {
  background: (css) => `bg(${css})`,
  text: (css) => `fg(${css})`,
};

const columns: GridColumn<Row>[] = [
  { key: 'code', title: 'コード', width: 80 },
  { key: 'name', title: '品名', width: 120 },
  { key: 'price', title: '単価', width: 80, align: 'right', editor: { type: 'number' }, valueFormatter: ({ value }) => `${Number(value).toLocaleString('en-US')}円` },
  {
    key: 'status',
    title: '状態',
    width: 80,
    conditionalFormat: { chips: { 好調: 'good', 不振: { tone: 'critical', label: '不振!' }, 注意: { color: '#ff8800' } } },
  },
  { key: 'yoy', title: '前年比', width: 80, editor: { type: 'number' }, conditionalFormat: { colorScale: { min: -10, max: 10 } } },
];
const rows: Row[] = [
  { id: 1, code: '00123', name: 'A & <B>', price: 1280, status: '好調', yoy: 5 },
  { id: 2, code: '1-2', name: '1 行目\n2 行目', price: 980, status: '不振', yoy: -10 },
  { id: 3, code: 'x', name: '"引用"', price: 50, status: '注意', yoy: 0 },
];

const input = (overrides: Partial<ClipboardHtmlInput<Row>> = {}): ClipboardHtmlInput<Row> => ({
  columns,
  rows: rows.map((row, viewIndex) => ({ row, viewIndex })),
  colors,
  conditionalFormat: {
    stats: new Map(),
    chipContext: (entry, column, value) => ({
      row: entry.row,
      rowIndex: entry.viewIndex,
      sourceRowIndex: entry.viewIndex,
      rowKey: entry.row.id,
      colIndex: columns.indexOf(column),
      value,
      column,
      isActive: false,
      isSelected: true,
      isEditing: false,
      readOnly: false,
    }),
  },
  ...overrides,
});

const parse = (html: string) => {
  const holder = document.createElement('div');
  holder.innerHTML = html;
  return holder.querySelector('table') as HTMLTableElement;
};

describe('buildClipboardHtml', () => {
  it('すべてのセルに罫線、寄せは列の align、文字は画面と同じ(valueFormatter)。エスケープとセルの中の改行', () => {
    const html = buildClipboardHtml(input());
    const table = parse(html);
    expect(table.getAttribute('style')).toBe('border-collapse:collapse;font-size:13px');
    expect(table.rows).toHaveLength(3);
    const first = table.rows[0]!.cells;
    expect(Array.from(first, (cell) => cell.textContent)).toEqual(['00123', 'A & <B>', '1,280円', '好調', '5']);
    expect(first[0]!.getAttribute('style')).toContain('border:1px solid bg(var(--ssg-panel-border));');
    expect(first[2]!.getAttribute('style')).toContain('text-align:right;');
    expect(first[0]!.getAttribute('style')).toContain('text-align:left;');
    // セルの文字はエスケープ(HTML の中で < > & " がそのまま文字になる)。
    expect(html).toContain('A &amp; &lt;B&gt;');
    expect(html).toContain('&quot;引用&quot;');
    // セルの中の改行は同じセルの中の改行。
    expect(html).toContain('1 行目<br style="mso-data-placement:same-cell">2 行目');
  });

  it('文字の列だけ「文字列」の書式(数値・日付の列とチェックボックスは付けない)', () => {
    const table = parse(buildClipboardHtml(input()));
    const style = (col: number) => table.rows[1]!.cells[col]!.getAttribute('style') ?? '';
    expect(style(0)).toContain('mso-number-format:"\\@";');
    expect(style(1)).toContain('mso-number-format:"\\@";');
    expect(style(2)).not.toContain('mso-number-format');
    expect(style(4)).not.toContain('mso-number-format');
    const dateColumns: GridColumn<{ d: string; c: boolean }>[] = [
      { key: 'd', title: '日付', width: 80, editor: { type: 'date' } },
      { key: 'c', title: '済', width: 40, editor: { type: 'checkbox' } },
    ];
    const other = parse(
      buildClipboardHtml({ columns: dateColumns, rows: [{ row: { d: '2026-12-03', c: true }, viewIndex: 0 }], colors }),
    );
    expect(other.rows[0]!.cells[0]!.getAttribute('style')).not.toContain('mso-number-format');
    expect(other.rows[0]!.cells[1]!.textContent).toBe('true');
  });

  it('チップは名前と色(背景と文字の両方)、カラースケールは背景とセルの文字の色。条件付き書式の機能が無ければ色を書かない', () => {
    const table = parse(buildClipboardHtml(input()));
    const style = (row: number, col: number) => table.rows[row]!.cells[col]!.getAttribute('style') ?? '';
    expect(style(0, 3)).toContain('background:bg(var(--ssg-cf-good-bg));color:fg(var(--ssg-cf-good));');
    expect(table.rows[1]!.cells[3]!.textContent).toBe('不振!');
    expect(style(1, 3)).toContain('background:bg(var(--ssg-cf-critical-bg));color:fg(var(--ssg-cf-critical));');
    // 任意の色のチップは、画面と同じく 14% を地と混ぜた背景。
    expect(style(2, 3)).toContain('background:bg(color-mix(in srgb, #ff8800 14%, var(--ssg-cell-bg)));color:fg(#ff8800);');
    // カラースケール(min -10 / max 10。-10 は淡い端の色)。
    expect(style(1, 4)).toContain('background:bg(color-mix(in srgb, var(--ssg-cf-seq-max) 0%, var(--ssg-cf-seq-min)));');
    expect(style(1, 4)).toContain('color:fg(var(--ssg-cell-text));');
    const plain = parse(buildClipboardHtml(input({ conditionalFormat: undefined })));
    expect(plain.innerHTML).not.toContain('background:bg(var(--ssg-cf');
    // 機能が無ければチップの名前も値のまま。
    expect(plain.rows[1]!.cells[3]!.textContent).toBe('不振');
  });

  it('子を持つ行の集計のセルは集計値で、条件付き書式を付けない', () => {
    const table = parse(
      buildClipboardHtml(input({ rows: [{ row: rows[0]!, viewIndex: 0, aggregates: { yoy: 99, price: 9000 } }] })),
    );
    expect(table.rows[0]!.cells[2]!.textContent).toBe('9,000円');
    expect(table.rows[0]!.cells[4]!.textContent).toBe('99');
    expect(table.rows[0]!.cells[4]!.getAttribute('style')).not.toContain('background');
    // 集計のセルは画面と同じ書式(合計行と同じ。件数は列の valueFormatter を通さない)。
    const counted = parse(
      buildClipboardHtml(
        input({
          columns: [{ ...columns[2]!, aggFunc: 'count' }],
          rows: [{ row: rows[0]!, viewIndex: 0, aggregates: { price: 12000 } }],
        }),
      ),
    );
    expect(counted.rows[0]!.cells[0]!.textContent).toBe('12,000');
  });

  it('状態チップは画面でチップを描くセルだけ(renderCell の列・チェックボックス・複数選択には付けない)。見出しも「文字列」の書式', () => {
    type Cell = { s: string; tags: string[] };
    const chips = { 好調: 'good' as const, 'a、b': 'good' as const, true: 'good' as const };
    const cellColumns: GridColumn<Cell>[] = [
      { key: 's', title: '2024', width: 80, conditionalFormat: { chips }, renderCell: () => null },
      { key: 's', title: '4-6', width: 80, conditionalFormat: { chips } },
      {
        key: 'tags',
        title: 'タグ',
        width: 80,
        editor: { type: 'select', multiple: true, options: [{ value: 'a', label: 'a' }, { value: 'b', label: 'b' }] },
        conditionalFormat: { chips },
      },
    ];
    const html = buildClipboardHtml<Cell>({
      columns: cellColumns,
      rows: [{ row: { s: '好調', tags: ['a', 'b'] }, viewIndex: 0 }],
      header: { groupRows: [], depths: [0, 0, 0] },
      conditionalFormat: {
        stats: new Map(),
        chipContext: (entry, column, value) => ({
          row: entry.row,
          rowIndex: 0,
          sourceRowIndex: 0,
          rowKey: 0,
          colIndex: cellColumns.indexOf(column),
          value,
          column,
          isActive: false,
          isSelected: true,
          isEditing: false,
          readOnly: false,
        }),
      },
      separator: '、',
      colors,
    });
    const table = parse(html);
    const style = (col: number) => table.rows[1]!.cells[col]!.getAttribute('style') ?? '';
    expect(style(0)).not.toContain('background');
    expect(style(1)).toContain('background:bg(var(--ssg-cf-good-bg));');
    expect(style(2)).not.toContain('background');
    expect(table.rows[0]!.cells[0]!.getAttribute('style')).toContain('mso-number-format:"\\@";');
  });

  it('見出しは太字で地の色。列のグループは段をつなげ、グループに入らない列は上の段から伸ばす(入れ子も)', () => {
    const tree = buildColumnGroupTree(
      [
        { key: 'item', title: '品目', children: ['code', 'name'] },
        { key: 'sales', title: '売上', headerAlign: 'center', children: ['price', { key: 'detail', title: '内訳', children: ['status', 'yoy'] }] },
      ],
      new Set(columns.map((column) => column.key)),
    ) as ColumnGroupTree;
    // TSV の見出し(copyFormat="text" でも同じ): グループの名前は最初の列、残りは空。
    expect(buildClipboardHeaderText(resolveClipboardHeaderLayout(tree, columns), columns)).toBe(
      '品目\t\t売上\t\t\n\t\t\t内訳\t\nコード\t品名\t単価\t状態\t前年比',
    );
    // コピーする列に掛からない段は入れない(品名と単価だけなら 1 段目だけ)。
    const middle = columns.slice(1, 3);
    expect(buildClipboardHeaderText(resolveClipboardHeaderLayout(tree, middle), middle)).toBe('品目\t売上\n品名\t単価');
    const all = parse(buildClipboardHtml(input({ header: resolveClipboardHeaderLayout(tree, columns), groupAlign: (key) => tree.groups.get(key)?.definition.headerAlign })));
    const headerRows = Array.from(all.rows).slice(0, 3);
    expect(headerRows.map((row) => Array.from(row.cells, (cell) => `${cell.textContent}:${cell.colSpan}x${cell.rowSpan}`))).toEqual([
      ['品目:2x1', '売上:3x1'],
      ['コード:1x2', '品名:1x2', '単価:1x2', '内訳:2x1'],
      ['状態:1x1', '前年比:1x1'],
    ]);
    const th = all.rows[0]!.cells[1]!.getAttribute('style') ?? '';
    expect(th).toContain('background:bg(var(--ssg-header-bg));color:fg(var(--ssg-header-text));font-weight:bold;');
    expect(th).toContain('text-align:center;');
    // 単価の見出しは列の align(right)。
    expect(all.rows[1]!.cells[2]!.getAttribute('style')).toContain('text-align:right;');
    expect(all.rows).toHaveLength(6);
    // グループに掛からない列だけをコピーしたら段なし(列の名前の 1 段)。
    const codeOnly = [columns[0]!];
    const single = parse(
      buildClipboardHtml(input({ columns: codeOnly, header: resolveClipboardHeaderLayout(null, codeOnly) })),
    );
    expect(Array.from(single.rows[0]!.cells, (cell) => cell.tagName)).toEqual(['TH']);
  });
});

describe('計算した色', () => {
  it('rgb() / rgba() / color(srgb …) / #hex を読み、透ける色は白い地に重ねる', () => {
    expect(parseComputedColor('rgb(15, 23, 42)')).toEqual([15, 23, 42, 1]);
    expect(parseComputedColor('rgb(15 23 42 / 50%)')).toEqual([15, 23, 42, 0.5]);
    expect(parseComputedColor('color(srgb 1 0.5 0)')).toEqual([255, 127.5, 0, 1]);
    expect(parseComputedColor('#abc')).toEqual([170, 187, 204, 1]);
    expect(parseComputedColor('oklch(0.5 0.1 200)')).toBeNull();
    expect(toOpaqueHex([0, 0, 0, 1])).toBe('#000000');
    expect(toOpaqueHex([0, 0, 0, 0.5])).toBe('#808080');
    expect(toOpaqueHex([255, 127.5, 0, 1])).toBe('#ff8000');
    expect(toOpaqueHex([10, 10, 10, 0])).toBeNull();
  });

  it('ライトの既定値は style.css のトークン定義の既定のブロックと同じ', () => {
    const lightBlock = stylesCss.slice(0, stylesCss.indexOf(':where(.ssg-theme-dark'));
    for (const [name, value] of Object.entries(LIGHT_COPY_TOKENS)) {
      const match = new RegExp(`${name}:\\s*([^;]+);`).exec(lightBlock);
      expect(match?.[1]?.trim(), name).toBe(value);
    }
  });

  it('表のセルの地が暗いときは、見えない要素にライトの既定値を書いてから読む。読み終えたら外す', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const computed = vi.spyOn(window, 'getComputedStyle').mockImplementation(
      () => ({ getPropertyValue: () => 'rgb(26, 27, 30)' }) as unknown as CSSStyleDeclaration,
    );
    const resolver = createClipboardColorResolver(host);
    const shell = host.querySelector('span') as HTMLSpanElement;
    const probe = host.querySelector('span > span') as HTMLSpanElement;
    expect(shell.style.display).toBe('none');
    expect(probe.style.getPropertyValue('--ssg-header-bg')).toBe('#f8fafc');
    computed.mockImplementation(() => ({ getPropertyValue: () => 'rgb(248, 250, 252)' }) as unknown as CSSStyleDeclaration);
    expect(resolver.background('#f8fafc')).toBe('#f8fafc');
    resolver.dispose();
    expect(host.querySelector('span')).toBeNull();
    // ライトの表(地が明るい)では書かない。
    computed.mockImplementation(() => ({ getPropertyValue: () => 'rgb(255, 255, 255)' }) as unknown as CSSStyleDeclaration);
    const light = createClipboardColorResolver(host);
    expect((host.querySelector('span > span') as HTMLSpanElement).style.getPropertyValue('--ssg-header-bg')).toBe('');
    // 決まっていないトークン(var() が無効)は親から受け継いだ目印の色になるので、決められない = null(表の文字の色を書かない)。
    computed.mockImplementation(() => ({ getPropertyValue: () => 'rgba(1, 2, 3, 0.5)' }) as unknown as CSSStyleDeclaration);
    expect(light.background('var(--ssg-cf-undefined)')).toBeNull();
    light.dispose();
    host.remove();
  });
});

describe('writeRichToClipboard', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(navigator, 'clipboard');
    Reflect.deleteProperty(globalThis, 'ClipboardItem');
    Reflect.deleteProperty(document, 'execCommand');
  });

  it('ClipboardItem があれば text/plain と text/html を 1 つの項目で書く', async () => {
    const items: Record<string, Blob>[] = [];
    Object.defineProperty(globalThis, 'ClipboardItem', {
      value: class {
        data: Record<string, Blob>;
        constructor(data: Record<string, Blob>) {
          this.data = data;
          items.push(data);
        }
      },
      configurable: true,
    });
    const write = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { write, writeText: vi.fn() }, configurable: true });
    await expect(writeRichToClipboard('a\tb', '<table></table>')).resolves.toBe(true);
    expect(write).toHaveBeenCalledTimes(1);
    expect(Object.keys(items[0]!)).toEqual(['text/plain', 'text/html']);
    expect(await items[0]!['text/html']!.text()).toBe('<table></table>');
  });

  it('ClipboardItem が無いブラウザは execCommand の copy イベントで両方を書く。それも書けなければ文字だけ', async () => {
    const written: Record<string, string> = {};
    Object.defineProperty(document, 'execCommand', {
      value: () => {
        const event = new Event('copy', { cancelable: true }) as Event & { clipboardData: unknown };
        event.clipboardData = { setData: (type: string, value: string) => (written[type] = value) };
        document.dispatchEvent(event);
        return true;
      },
      configurable: true,
    });
    await expect(writeRichToClipboard('a\tb', '<table></table>')).resolves.toBe(true);
    expect(written).toEqual({ 'text/plain': 'a\tb', 'text/html': '<table></table>' });
    // copy イベントが来ない(書けない)ときは文字だけで書き直す。
    Object.defineProperty(document, 'execCommand', { value: () => true, configurable: true });
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    await expect(writeRichToClipboard('x', '<table></table>')).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledWith('x');
  });
});