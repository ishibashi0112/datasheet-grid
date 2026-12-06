// @vitest-environment jsdom
// 結合の隠れた所にアクティブセルが残ったときの Delete(最小の再現)
import { afterEach, beforeAll, expect, it } from 'vitest';
import { useState } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid/testing';
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';

type R = { id: string; g: string; n: number };
const columns: GridColumn<R>[] = [
  { key: 'g', title: 'グループ', spanRows: true },
  { key: 'n', title: '番号' },
];
let h: SpreadsheetGridHandle<R> | null = null;
let calls: R[][] = [];
function T() {
  const [rows, setRows] = useState<R[]>([
    { id: 'a', g: 'X', n: 3 },
    { id: 'b', g: 'X', n: 1 },
    { id: 'c', g: 'Y', n: 2 },
  ]);
  return <SpreadsheetGrid ref={(x) => { h = x; }} rows={rows} onRowsChange={(next) => { calls.push(next); setRows(next); }} columns={columns} rowKeyGetter={(r) => r.id} />;
}
beforeAll(() => installJsdomLayoutStubs());
afterEach(() => { cleanup(); calls = []; });

it('並べ替えを外すと隠れた所に残る → Delete は値を変えずに onRowsChange を呼ぶ', async () => {
  const user = userEvent.setup();
  const { container } = render(<T />);
  act(() => h!.applyState({ sort: [{ columnKey: 'n', direction: 'asc' }] })); // b(X) c(Y) a(X) = 結合なし
  const second = container.querySelectorAll('[data-pane="center"].ssg-body-row')[1]!;
  expect(second.getAttribute('data-row-key')).toBe('c');
  await user.click(second.querySelector('[data-ssg-col-key="g"]')!); // c の g(行 1)
  act(() => h!.applyState({ sort: [] })); // a(X) b(X) c(Y) = a-b が結合。行 1 は b = 隠れた所
  const out = {
    active: h!.getActiveCell(),
    selection: h!.getSelection(),
    spanA: container.querySelector('[data-row-key="a"] [data-ssg-col-key="g"]')!.getAttribute('aria-rowspan'),
    canUndoBefore: h!.canUndo(),
  };
  await user.keyboard('{Delete}');
  const after = { calls: calls.map((c) => c.map((r) => `${r.id}:${r.g}`)), canUndo: h!.canUndo() };
  console.log(JSON.stringify({ out, after }));
  // ドキュメントの「Delete は結合したすべての行に同じ値を書く」なら a / b の g が空になるはず
  expect(after.calls[0]).toEqual(['a:', 'b:', 'c:Y']);
});

it('ハンドルの setActiveCell で隠れた所を指したとき', async () => {
  const user = userEvent.setup();
  render(<T />);
  act(() => h!.setActiveCell({ row: 1, col: 0 }));
  act(() => h!.focus());
  const out = { active: h!.getActiveCell(), selection: h!.getSelection() };
  await user.keyboard('{Delete}');
  console.log(JSON.stringify({ out, calls: calls.map((c) => c.map((r) => `${r.id}:${r.g}`)) }));
});
