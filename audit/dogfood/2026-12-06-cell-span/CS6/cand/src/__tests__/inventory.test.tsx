// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, within, fireEvent } from '@testing-library/react';
afterEach(cleanup);
import userEvent from '@testing-library/user-event';
import { createRef, useState } from 'react';
import { SpreadsheetGrid, preloadGridPopups, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid/testing';
import { itemColumns, itemColumnGroups } from '../columns';
import { makeItems, type Item } from '../data';

beforeAll(async () => {
  installJsdomLayoutStubs({ width: 1600, height: 800 });
  await preloadGridPopups();
});

const norm = (html: string) => html.replace(/(_r_[0-9a-z]+_|«r[0-9a-z]+»|:r[0-9a-z]+:)/g, 'ID');

function Inventory(props: {
  gridRef: React.RefObject<SpreadsheetGridHandle<Item> | null>;
  onChange: (rows: Item[]) => void;
  onState?: (s: unknown) => void;
  pagination?: boolean;
}) {
  const [rows, setRows] = useState(() => makeItems(120));
  return (
    <SpreadsheetGrid<Item>
      ref={props.gridRef}
      rows={rows}
      onRowsChange={(next) => {
        props.onChange(next);
        setRows(next);
      }}
      columns={itemColumns}
      columnGroups={itemColumnGroups}
      rowKeyGetter={(row) => row.id}
      trackChanges
      excelShortcuts
      fillHandle
      find={{ replace: true }}
      totalRow
      pagination={props.pagination ? { pageSize: 20 } : undefined}
      onStateChange={props.onState}
    />
  );
}

function cellOf(container: HTMLElement, rowKey: string, colKey: string) {
  return container.querySelector<HTMLElement>(`.ssg-body-row[data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`)!;
}

describe('在庫の表(結合なし)', () => {
  it('最初の描画の DOM', () => {
    const gridRef = createRef<SpreadsheetGridHandle<Item>>();
    const { container } = render(<Inventory gridRef={gridRef} onChange={() => {}} />);
    expect(container.querySelectorAll('[data-pane="center"].ssg-body-row').length).toMatchSnapshot('center rows');
    expect(norm(container.querySelector('.ssg-root')!.outerHTML)).toMatchSnapshot('dom');
  });

  it('品名を直す・貼り付け・Delete・元に戻す', async () => {
    const user = userEvent.setup();
    const gridRef = createRef<SpreadsheetGridHandle<Item>>();
    const onChange = vi.fn();
    const { container } = render(<Inventory gridRef={gridRef} onChange={onChange} />);
    await user.dblClick(cellOf(container, 'it-2', 'name'));
    const input = screen.getByRole('textbox', { name: '品名 を編集' });
    await user.clear(input);
    await user.type(input, 'ノート{Enter}');
    expect(screen.getByText('ノート')).toBeTruthy();
    await user.click(cellOf(container, 'it-5', 'name'));
    await user.paste('A品\t9\nB品\t8');
    await user.click(cellOf(container, 'it-8', 'supplier'));
    await user.keyboard('{Shift>}{ArrowDown}{ArrowDown}{/Shift}{Delete}');
    await user.keyboard('{Control>}z{/Control}');
    const calls = onChange.mock.calls.map(([rows]: Item[][]) =>
      rows.filter((r, i) => r !== makeItems(120)[i] && JSON.stringify(r) !== JSON.stringify(makeItems(120)[i])).map((r) => r.id + ':' + r.name + ':' + r.qty + ':' + r.supplier),
    );
    expect(calls).toMatchSnapshot('onRowsChange');
    expect(gridRef.current!.getChanges()).toMatchSnapshot('changes');
    expect(gridRef.current!.getSelection()).toMatchSnapshot('selection');
  });

  it('コピーした文字', async () => {
    const user = userEvent.setup();
    const gridRef = createRef<SpreadsheetGridHandle<Item>>();
    const { container } = render(<Inventory gridRef={gridRef} onChange={() => {}} />);
    await user.click(cellOf(container, 'it-3', 'name'));
    await user.keyboard('{Shift>}{ArrowDown}{ArrowDown}{ArrowRight}{ArrowRight}{/Shift}');
    await user.keyboard('{Control>}c{/Control}');
    expect(await navigator.clipboard.readText()).toMatchSnapshot('tsv');
  });

  it('ページ送り・状態・書き出し', async () => {
    const user = userEvent.setup();
    const gridRef = createRef<SpreadsheetGridHandle<Item>>();
    const onState = vi.fn();
    const { container } = render(<Inventory gridRef={gridRef} onChange={() => {}} onState={onState} pagination />);
    await user.click(screen.getByRole('button', { name: 'ページ 2' }));
    const keys = [...container.querySelectorAll('[data-pane="center"].ssg-body-row')].map((e) => e.getAttribute('data-row-key'));
    expect(keys).toMatchSnapshot('page 2 keys');
    expect(gridRef.current!.getPageInfo()).toMatchSnapshot('page info');
    act(() => gridRef.current!.applyState({ sort: [{ columnKey: 'qty', direction: 'desc' }] }));
    expect(gridRef.current!.getState()).toMatchSnapshot('state');
    expect(onState.mock.calls).toMatchSnapshot('onStateChange calls');
    expect(gridRef.current!.exportCsv({ scope: 'page' })).toMatchSnapshot('csv page');
    expect(gridRef.current!.getExportData({ scope: 'page', includeColumnGroups: true, includeRowKeys: true })).toMatchSnapshot('export page');
    const grid = screen.getByRole('grid');
    expect(within(grid).getAllByRole('row').length).toMatchSnapshot('rows in grid');
  });

  it('スクロールした後の行', () => {
    const gridRef = createRef<SpreadsheetGridHandle<Item>>();
    const { container } = render(<Inventory gridRef={gridRef} onChange={() => {}} />);
    const scroller = container.querySelector<HTMLElement>('.ssg-scroll-container')!;
    scroller.scrollTop = 80 * 36;
    fireEvent.scroll(scroller);
    const keys = [...container.querySelectorAll('[data-pane="center"].ssg-body-row')].map((e) => e.getAttribute('data-row-key'));
    expect(keys).toMatchSnapshot('keys after scroll');
  });
});
