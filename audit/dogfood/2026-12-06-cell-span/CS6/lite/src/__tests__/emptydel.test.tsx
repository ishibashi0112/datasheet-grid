// @vitest-environment jsdom
import { afterEach, beforeAll, expect, it } from 'vitest';
import { useState } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid/testing';
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';

type R = { id: string; g: string };
const columns: GridColumn<R>[] = [{ key: 'g', title: 'g' }];
let h: SpreadsheetGridHandle<R> | null = null;
let calls = 0;
function T() {
  const [rows, setRows] = useState<R[]>([{ id: 'a', g: '' }, { id: 'b', g: 'x' }]);
  return <SpreadsheetGrid ref={(x) => { h = x; }} rows={rows} onRowsChange={(n) => { calls++; setRows(n); }} columns={columns} rowKeyGetter={(r) => r.id} />;
}
beforeAll(() => installJsdomLayoutStubs());
afterEach(() => cleanup());
it('空のセルの Delete', async () => {
  const user = userEvent.setup();
  const { container } = render(<T />);
  await user.click(container.querySelector('[data-row-key="a"] [data-ssg-col-key="g"]')!);
  await user.keyboard('{Delete}');
  console.log(JSON.stringify({ calls, canUndo: h!.canUndo() }));
  expect(calls).toBe(0);
  act(() => {});
});
