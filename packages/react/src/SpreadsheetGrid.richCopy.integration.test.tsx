// 追加(1.12.0 / 書式つきのコピー): copyFormat="rich" / copyHeaders の結合テストです。Ctrl+C で text/plain(TSV)と text/html
//   (表)を 1 つの ClipboardItem で書く・見出しの行と列のグループの段・切り取りは見出し無し・既定('text')と機能の無い
//   構成は今までどおり writeText だけ(機能が無いと開発時に警告)を固定します。
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeAll, afterAll, afterEach, beforeEach } from 'vitest';
import { render, cleanup, act, fireEvent } from '@testing-library/react';
import { SpreadsheetGrid } from './SpreadsheetGrid';
import { createSpreadsheetGrid } from './createSpreadsheetGrid';
import { installJsdomLayoutStubs } from './testing';
import type { GridColumn, GridColumnGroup, SpreadsheetGridProps } from './model/gridTypes';

type Row = { id: number; name: string; price: number; status: string };
const columns: GridColumn<Row>[] = [
  { key: 'name', title: '品名', width: 160 },
  { key: 'price', title: '単価', width: 90, align: 'right', editor: { type: 'number' } },
  { key: 'status', title: '状態', width: 90, conditionalFormat: { chips: { 好調: 'good' } } },
];
const columnGroups: GridColumnGroup[] = [{ key: 'sales', title: '売上', children: ['price', 'status'] }];
const rows: Row[] = [
  { id: 1, name: '大阪 <たこ焼き>', price: 480, status: '好調' },
  { id: 2, name: '京都', price: 980, status: '不振' },
];

let restore: () => void;
beforeAll(() => {
  restore = installJsdomLayoutStubs();
});
afterAll(() => {
  restore();
});

let items: Record<string, Blob>[];
let writeText: ReturnType<typeof vi.fn>;
beforeEach(() => {
  items = [];
  writeText = vi.fn(() => Promise.resolve());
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
  Object.defineProperty(navigator, 'clipboard', {
    value: { write: vi.fn(() => Promise.resolve()), writeText },
    configurable: true,
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  Reflect.deleteProperty(globalThis, 'ClipboardItem');
  Reflect.deleteProperty(navigator, 'clipboard');
});

const shell = (container: HTMLElement) => container.querySelector('.ssg-shell') as HTMLElement;
const flush = async () => {
  await act(async () => {
    for (let i = 0; i < 4; i += 1) {
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
  });
};
const copyAll = async (container: HTMLElement, key = 'c') => {
  act(() => {
    fireEvent.keyDown(shell(container), { key: 'a', ctrlKey: true });
  });
  act(() => {
    fireEvent.keyDown(shell(container), { key, ctrlKey: true });
  });
  await flush();
};
const props = (overrides: Partial<SpreadsheetGridProps<Row>> = {}): SpreadsheetGridProps<Row> => ({
  rows,
  columns,
  rowKeyGetter: (row) => row.id,
  onRowsChange: () => {},
  ...overrides,
});

describe('1.12.0: 書式つきのコピー(copyFormat / copyHeaders)', () => {
  it('copyFormat="rich" は TSV と表を 1 つの項目で書く。copyHeaders で見出しの行と列のグループの段', async () => {
    const { container } = render(<SpreadsheetGrid<Row> {...props({ copyFormat: 'rich', copyHeaders: true, columnGroups })} />);
    await copyAll(container);
    expect(writeText).not.toHaveBeenCalled();
    expect(items).toHaveLength(1);
    expect(await items[0]!['text/plain']!.text()).toBe('\t売上\t\n品名\t単価\t状態\n大阪 <たこ焼き>\t480\t好調\n京都\t980\t不振');
    const html = await items[0]!['text/html']!.text();
    const holder = document.createElement('div');
    holder.innerHTML = html;
    const table = holder.querySelector('table') as HTMLTableElement;
    expect(Array.from(table.rows, (row) => Array.from(row.cells, (cell) => cell.textContent))).toEqual([
      ['品名', '売上'],
      ['単価', '状態'],
      ['大阪 <たこ焼き>', '480', '好調'],
      ['京都', '980', '不振'],
    ]);
    expect(table.rows[0]!.cells[0]!.rowSpan).toBe(2);
    expect(table.rows[0]!.cells[1]!.colSpan).toBe(2);
    expect(table.rows[2]!.cells[1]!.getAttribute('style')).toContain('text-align:right;');
    expect(table.rows[2]!.cells[0]!.getAttribute('style')).toContain('mso-number-format:"\\@";');
  });

  it('切り取りも書式つき(見出しは入れない)', async () => {
    const { container } = render(<SpreadsheetGrid<Row> {...props({ copyFormat: 'rich', copyHeaders: true })} />);
    await copyAll(container, 'x');
    expect(await items[0]!['text/plain']!.text()).toBe('大阪 <たこ焼き>\t480\t好調\n京都\t980\t不振');
    expect(await items[0]!['text/html']!.text()).not.toContain('<th');
  });

  it('既定(copyFormat 無し)は今までどおり writeText だけ。copyHeaders だけでも文字に見出し', async () => {
    const { container } = render(<SpreadsheetGrid<Row> {...props()} />);
    await copyAll(container);
    expect(items).toHaveLength(0);
    expect(writeText).toHaveBeenLastCalledWith('大阪 <たこ焼き>\t480\t好調\n京都\t980\t不振');
    cleanup();
    const view = render(<SpreadsheetGrid<Row> {...props({ copyHeaders: true })} />);
    await copyAll(view.container);
    expect(writeText).toHaveBeenLastCalledWith('品名\t単価\t状態\n大阪 <たこ焼き>\t480\t好調\n京都\t980\t不振');
  });

  it('/lite で richCopyFeature が無いと文字だけ(開発時に警告)。copyHeaders は本体なので効く', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const LiteGrid = createSpreadsheetGrid({ features: {} });
    const { container } = render(<LiteGrid<Row> {...props({ copyFormat: 'rich', copyHeaders: true })} />);
    await copyAll(container);
    expect(items).toHaveLength(0);
    expect(writeText).toHaveBeenLastCalledWith('品名\t単価\t状態\n大阪 <たこ焼き>\t480\t好調\n京都\t980\t不振');
    expect(warn.mock.calls.some(([message]) => String(message).includes('richCopy: richCopyFeature'))).toBe(true);
  });
});