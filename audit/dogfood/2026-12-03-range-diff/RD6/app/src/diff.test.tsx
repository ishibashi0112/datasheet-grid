// @vitest-environment jsdom
// 差分の表示と範囲の飾りのテスト(ガイド「テスト」の書き方で)
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useState } from 'react';
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid/testing';
import { SpreadsheetGrid, type GridColumn, type GridRangeDecoration, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';

type Item = { code: string; name: string; qty: number | null };
const columns: GridColumn<Item>[] = [
  { key: 'code', title: '品番', width: 100 },
  { key: 'name', title: '品名', width: 160, editable: true },
  { key: 'qty', title: '数量', width: 90, align: 'right', editable: true, editor: { type: 'number' } },
];
const november: Item[] = [
  { code: 'A-1', name: 'ボルト', qty: 120 },
  { code: 'A-2', name: 'ナット', qty: 80 },
  { code: 'A-3', name: 'ワッシャー', qty: 40 },
];
const december: Item[] = [
  { code: 'A-1', name: 'ボルト', qty: 150 }, // 変更
  // A-2 は削除
  { code: 'A-3', name: 'ワッシャー', qty: 40 },
  { code: 'A-4', name: 'スペーサー', qty: 10 }, // 追加
];

function Diff({ handle, decorations }: { handle: React.RefObject<SpreadsheetGridHandle<Item> | null>; decorations?: GridRangeDecoration[] }) {
  const [rows, setRows] = useState(december);
  return (
    <SpreadsheetGrid
      ref={handle}
      rows={rows}
      onRowsChange={setRows}
      columns={columns}
      rowKeyGetter={(row) => row.code}
      trackChanges={{ baseline: november, showRemoved: true }}
      rangeDecorations={decorations}
    />
  );
}

beforeAll(() => {
  installJsdomLayoutStubs();
});
afterEach(() => cleanup());

describe('差分の表示', () => {
  it('変更・追加・削除の印と件数、getChanges', async () => {
    const handle = createRef<SpreadsheetGridHandle<Item>>();
    const { container } = render(<Diff handle={handle} />);
    await waitFor(() => expect(container.querySelector('.ssg-root--diff')).toBeTruthy());
    expect(container.querySelectorAll('.ssg-body-row--removed').length).toBeGreaterThan(0);
    expect(screen.getByText('追加 1 行')).toBeTruthy();
    expect(screen.getByText('削除 1 行')).toBeTruthy();
    expect(screen.getByText('変更 1 セル(1 行)')).toBeTruthy();
    const changes = handle.current!.getChanges();
    expect(changes.rows.map((r) => [r.rowKey, r.columnKeys])).toEqual([['A-1', ['qty']]]);
    expect(changes.added?.map((r) => r.rowKey)).toEqual(['A-4']);
    expect(changes.removed?.map((r) => r.rowKey)).toEqual(['A-2']);
    // 変更のセルの説明
    const changed = container.querySelector<HTMLElement>('.ssg-body-cell--unsaved')!;
    expect(changed.getAttribute('aria-description')).toContain('変更(前: 120)');
    // 削除の行の行番号の名前
    expect(screen.getAllByRole('rowheader', { name: '削除した行' }).length).toBeGreaterThan(0);
  });

  it('baseline の値へ打ち直すと印が消える / ▼ で変更へ移る', async () => {
    const user = userEvent.setup();
    const handle = createRef<SpreadsheetGridHandle<Item>>();
    const { container } = render(<Diff handle={handle} />);
    await waitFor(() => expect(container.querySelector('.ssg-body-cell--unsaved')).toBeTruthy());
    await user.click(screen.getByRole('button', { name: '次の変更へ' }));
    expect(handle.current!.getActiveCell()).toEqual({ row: 0, col: 2 });
    const cell = container.querySelector<HTMLElement>('.ssg-body-cell--unsaved')!;
    await user.dblClick(cell);
    const all = screen.getAllByLabelText('数量 を編集');
    console.log('number editor', all.map((e) => `${e.tagName} type=${e.getAttribute('type')} role=${e.getAttribute('role')} cls=${e.className}`));
    const input = all.find((e) => e.tagName === 'INPUT')!;
    await user.clear(input);
    await user.type(input, '120{Enter}');
    await waitFor(() => expect(container.querySelector('.ssg-body-cell--unsaved')).toBeNull());
    expect(screen.getByText('変更 0 セル(0 行)')).toBeTruthy();
  });

  it('revertChanges で baseline へ戻る(1 回の変更として元に戻せる)', async () => {
    const handle = createRef<SpreadsheetGridHandle<Item>>();
    const { container } = render(<Diff handle={handle} />);
    await waitFor(() => expect(container.querySelector('.ssg-body-row--removed')).toBeTruthy());
    const { act } = await import('@testing-library/react');
    act(() => handle.current!.revertChanges());
    await waitFor(() => expect(screen.getByText('変更 0 セル(0 行)')).toBeTruthy());
    expect(container.querySelector('.ssg-body-row--removed')).toBeNull();
    expect(handle.current!.getChanges().removedCount).toBe(0);
    // 中央のペインの行のキー(重なった行が残っていないか)
    const keys = [...container.querySelectorAll('[data-pane="center"].ssg-body-row')].map((r) => `${r.getAttribute('data-row-key')}@${(r as HTMLElement).style.transform}`);
    console.log('rows after revert', keys);
    expect(keys.filter((k) => k.startsWith('A-1@')).length).toBe(1);
    act(() => handle.current!.undo());
    await waitFor(() => expect(screen.getByText('削除 1 行')).toBeTruthy());
  });
});

describe('範囲の飾り', () => {
  it('枠と名札を描き、範囲のセルの説明に名札が入る', async () => {
    const user = userEvent.setup();
    const handle = createRef<SpreadsheetGridHandle<Item>>();
    const { container } = render(<Diff handle={handle} decorations={[{ id: 'chk', rowKeys: ['A-3', 'A-4'], columnKeys: ['name', 'qty'], label: '確認中', fill: true }]} />);
    await waitFor(() => expect(container.querySelector('.ssg-range-decoration')).toBeTruthy());
    const frame = container.querySelector<HTMLElement>('.ssg-range-decoration[data-ssg-range-decoration="chk"]')!;
    expect(frame.classList.contains('ssg-range-decoration--fill')).toBe(true);
    expect(frame.getAttribute('aria-hidden') ?? frame.closest('[aria-hidden]')?.getAttribute('aria-hidden')).toBe('true');
    expect(container.querySelector('.ssg-range-decoration-label')?.textContent).toBe('確認中');
    // 枠の位置(スタブの下でも行の高さと列の幅で決まる)
    const style = frame.getAttribute('style');
    // セルの説明
    const cell = screen.getByText('ワッシャー').closest<HTMLElement>('[role="gridcell"]')!;
    await user.click(cell);
    await waitFor(() => expect(cell.getAttribute('aria-description') ?? '').toContain('確認中'));
    expect(style).toBeTruthy();
  });
});
