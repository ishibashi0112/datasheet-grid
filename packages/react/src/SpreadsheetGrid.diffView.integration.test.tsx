// 追加(1.13.0 / 差分の表示 trackChanges の baseline): 結合テストです。変更のセルの色と説明・追加の行・削除の行(showRemoved)・
//   変更のある行だけ(changedOnly)・前の値(showOriginal)・下部バーの件数と ▲ ▼・ハンドルの goToNextChange / goToPrevChange・
//   getChanges / revertChanges・markChangesSaved の警告・onRowsChange の無い表・showRemoved が効かない組み合わせの警告を固定します。
// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import { render, cleanup, act, fireEvent } from '@testing-library/react';
import { createRef, useEffect, useState } from 'react';
import type { Ref } from 'react';
import { SpreadsheetGrid } from './SpreadsheetGrid';
import { installJsdomLayoutStubs } from './testing';
import type { GridColumn, SpreadsheetGridHandle, SpreadsheetGridProps } from './model/gridTypes';

let restore: () => void;
beforeAll(() => {
  restore = installJsdomLayoutStubs();
});
afterAll(() => {
  restore();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

type Row = { code: string; name: string; price: number };
const columns: GridColumn<Row>[] = [
  { key: 'code', title: '品番', width: 80, readOnly: true },
  { key: 'name', title: '品名', width: 140, editable: true },
  { key: 'price', title: '単価', width: 100, editable: true, editor: { type: 'number' }, valueFormatter: ({ value }) => `${String(value)} 円` },
];
// 11 月の表(baseline)と 12 月の表: P1 の単価を変更・P3 を削除・P9 を追加。
const november: Row[] = [
  { code: 'P1', name: 'ボルト', price: 100 },
  { code: 'P2', name: 'ナット', price: 50 },
  { code: 'P3', name: '座金', price: 30 },
  { code: 'P4', name: 'ねじ', price: 80 },
];
const december = (): Row[] => [{ ...november[0]!, price: 120 }, november[1]!, november[3]!, { code: 'P9', name: 'ナット大', price: 60 }];

let currentRows: Row[] = [];

function Harness({ gridRef, extra }: { gridRef: Ref<SpreadsheetGridHandle<Row>>; extra?: Partial<SpreadsheetGridProps<Row>> }) {
  const [rows, setRows] = useState<Row[]>(december);
  useEffect(() => {
    currentRows = rows;
  }, [rows]);
  return (
    <SpreadsheetGrid
      ref={gridRef}
      columns={columns}
      rows={rows}
      onRowsChange={setRows}
      rowKeyGetter={(row) => row.code}
      trackChanges={{ baseline: november, showRemoved: true }}
      {...extra}
    />
  );
}

const setup = (extra?: Partial<SpreadsheetGridProps<Row>>) => {
  const ref = createRef<SpreadsheetGridHandle<Row>>();
  const utils = render(<Harness gridRef={ref} extra={extra} />);
  const shell = utils.container.querySelector<HTMLElement>('.ssg-shell')!;
  return { ...utils, ref, shell };
};

// 中央のペインの行のキーの並び(削除の行は先頭に「-」)。
const rowKeys = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('.ssg-body-row[data-row-key]'))
    .filter((el) => el.querySelector('[data-ssg-col-key="name"]') !== null)
    .map((el) => `${el.classList.contains('ssg-body-row--removed') ? '-' : ''}${el.getAttribute('data-row-key')}`);
const cellOf = (container: HTMLElement, rowKey: string, columnKey: string) =>
  container.querySelector<HTMLElement>(`.ssg-body-row[data-row-key="${rowKey}"] [data-ssg-col-key="${columnKey}"]`);
const changedCells = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('.ssg-body-cell--unsaved')).map(
    (el) => `${el.closest('.ssg-body-row')?.getAttribute('data-row-key')}:${el.getAttribute('data-ssg-col-key')}`,
  );
const barParts = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('.ssg-bar-chip--diff .ssg-bar-diff-part')).map(
    (el) => `${el.getAttribute('data-kind')}=${el.querySelector('.ssg-bar-diff-count')?.textContent}`,
  );
const navButtons = (container: HTMLElement) => Array.from(container.querySelectorAll<HTMLButtonElement>('.ssg-bar-diff-nav-btn'));
const editorInput = (container: HTMLElement) => container.querySelector<HTMLInputElement>('.ssg-cell-editor-input');

describe('trackChanges の baseline(差分の表示)', () => {
  it('変更のセル・追加の行・削除の行の印と説明、下部バーの件数', () => {
    const utils = setup();
    const root = utils.container.querySelector('.ssg-root')!;
    expect(root.classList.contains('ssg-root--diff')).toBe(true);
    // 削除の行は baseline ですぐ前にあった行(P2)の次。
    expect(rowKeys(utils.container)).toEqual(['P1', 'P2', '-P3', 'P4', 'P9']);
    expect(changedCells(utils.container)).toEqual(['P1:price']);
    const price = cellOf(utils.container, 'P1', 'price')!;
    expect(price.getAttribute('data-ssg-tooltip')).toBe('変更(前: 100 円)');
    // 追加の行。
    const added = utils.container.querySelector('.ssg-body-row[data-row-key="P9"]')!;
    expect(added.classList.contains('ssg-body-row--added')).toBe(true);
    // 削除の行は baseline の値で読み取り専用、行番号は「−」と読み上げの名前、行番号の番号を取らない。
    const removedCell = cellOf(utils.container, 'P3', 'name')!;
    expect(removedCell.textContent).toBe('座金');
    expect(removedCell.getAttribute('aria-readonly')).toBe('true');
    const removedHeader = utils.container.querySelector('.ssg-body-row[data-row-key="P3"] .ssg-row-header-cell')!;
    expect(removedHeader.classList.contains('ssg-row-header-cell--removed')).toBe(true);
    expect(removedHeader.textContent).toBe('−削除した行');
    const headerOfP4 = utils.container.querySelector('.ssg-body-row[data-row-key="P4"] .ssg-row-header-cell')!;
    expect(headerOfP4.textContent).toBe('3');
    // 下部バーは差分の件数(未保存のチップは出さない)。
    expect(barParts(utils.container)).toEqual(['added=追加 1 行', 'removed=削除 1 行', 'changed=変更 1 セル(1 行)']);
    expect(utils.container.querySelector('.ssg-bar-chip--unsaved')).toBeNull();
    // getChanges は baseline と比べた結果。
    const changes = utils.ref.current!.getChanges();
    expect(changes.rows.map((row) => [row.rowKey, row.columnKeys, row.original.price])).toEqual([['P1', ['price'], 100]]);
    expect(changes.added?.map((item) => item.rowKey)).toEqual(['P9']);
    expect(changes.removed?.map((item) => item.rowKey)).toEqual(['P3']);
  });

  it('打ち直せば印が消え、baseline の値へ戻す(revertChanges)', () => {
    const utils = setup();
    act(() => {
      utils.ref.current?.setActiveCell({ row: 1, col: 1 });
    });
    fireEvent.keyDown(utils.shell, { key: 'F2' });
    fireEvent.change(editorInput(utils.container)!, { target: { value: 'ナット改' } });
    fireEvent.keyDown(editorInput(utils.container)!, { key: 'Enter' });
    expect(changedCells(utils.container)).toEqual(['P1:price', 'P2:name']);
    expect(barParts(utils.container)[2]).toBe('changed=変更 2 セル(2 行)');
    act(() => {
      utils.ref.current?.revertChanges(['P1']);
    });
    expect(currentRows[0]?.price).toBe(100);
    expect(changedCells(utils.container)).toEqual(['P2:name']);
    // 打ち直して baseline の値へ戻すと印が消える。
    act(() => {
      utils.ref.current?.setActiveCell({ row: 1, col: 1 });
    });
    fireEvent.keyDown(utils.shell, { key: 'F2' });
    fireEvent.change(editorInput(utils.container)!, { target: { value: 'ナット' } });
    fireEvent.keyDown(editorInput(utils.container)!, { key: 'Enter' });
    expect(changedCells(utils.container)).toEqual([]);
  });

  it('goToNextChange / goToPrevChange と下部バーの ▲ ▼ は表示の順に回り、端から反対の端へ', () => {
    const utils = setup();
    const handle = () => utils.ref.current!;
    const where = () => {
      const target = utils.container.querySelector('.ssg-body-row--change-target');
      if (target) {
        return `row:${target.getAttribute('data-row-key')}`;
      }
      const active = handle().getActiveCell();
      return active ? `${active.row}:${active.col}` : 'none';
    };
    const visited: string[] = [];
    for (let i = 0; i < 4; i += 1) {
      act(() => {
        expect(handle().goToNextChange()).toBe(true);
      });
      visited.push(where());
    }
    // P1 の単価(表示の行 0・列 2)→ 削除の行 P3 → 追加の行 P9(表示の行 4。列は今の列のまま)→ 最初へ。
    expect(visited).toEqual(['0:2', 'row:P3', '4:2', '0:2']);
    act(() => {
      handle().goToPrevChange();
    });
    expect(where()).toBe('4:2');
    // ボタンも同じ。押した後もフォーカスはボタンに残る。
    const [prev, next] = navButtons(utils.container);
    expect(prev?.getAttribute('aria-label')).toBe('前の変更へ');
    act(() => {
      prev!.focus();
      fireEvent.click(prev!);
    });
    expect(where()).toBe('row:P3');
    expect(document.activeElement).toBe(prev);
    act(() => {
      fireEvent.click(next!);
    });
    expect(where()).toBe('4:2');
    // 削除の行の目印はアクティブセルを動かすと外れる。
    act(() => {
      fireEvent.click(prev!);
    });
    expect(where()).toBe('row:P3');
    act(() => {
      handle().setActiveCell({ row: 0, col: 1 });
    });
    expect(utils.container.querySelector('.ssg-body-row--change-target')).toBeNull();
  });

  it('変更が無ければ ▲ ▼ は押せず、goToNextChange は false', () => {
    const utils = setup({ rows: november, trackChanges: { baseline: november } });
    expect(barParts(utils.container)).toEqual(['added=追加 0 行', 'removed=削除 0 行', 'changed=変更 0 セル(0 行)']);
    expect(navButtons(utils.container).every((button) => button.disabled)).toBe(true);
    let moved = true;
    act(() => {
      moved = utils.ref.current!.goToNextChange();
    });
    expect(moved).toBe(false);
  });

  it('changedOnly は変更のある行と削除の行だけ・showOriginal は前の値をセルに並べる', () => {
    const utils = setup({ trackChanges: { baseline: november, showRemoved: true, changedOnly: true, showOriginal: true } });
    expect(rowKeys(utils.container)).toEqual(['P1', '-P3', 'P9']);
    const price = cellOf(utils.container, 'P1', 'price')!;
    expect(price.classList.contains('ssg-body-cell--with-original')).toBe(true);
    expect(price.querySelector('.ssg-diff-original')?.textContent).toBe('100 円');
    // 件数は絞っても変わらない。
    expect(barParts(utils.container)).toEqual(['added=追加 1 行', 'removed=削除 1 行', 'changed=変更 1 セル(1 行)']);
  });

  it('削除の行はキーで読み飛ばす(↓ で削除の行を飛ばして次のデータの行へ)', () => {
    const utils = setup();
    act(() => {
      utils.ref.current?.setActiveCell({ row: 1, col: 1 });
    });
    fireEvent.keyDown(utils.shell, { key: 'ArrowDown' });
    expect(utils.ref.current?.getActiveCell()).toEqual({ row: 3, col: 1 });
  });

  it('onRowsChange の無い表でも比べる・markChangesSaved は何もせず開発時に警告', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const utils = render(
      <SpreadsheetGrid
        ref={ref}
        columns={columns}
        rows={december()}
        rowKeyGetter={(row) => row.code}
        trackChanges={{ baseline: november }}
      />,
    );
    expect(changedCells(utils.container)).toEqual(['P1:price']);
    expect(warn.mock.calls.some((call) => String(call[0]).includes('onRowsChange'))).toBe(false);
    act(() => {
      ref.current?.markChangesSaved();
    });
    expect(changedCells(utils.container)).toEqual(['P1:price']);
    expect(warn.mock.calls.some((call) => String(call[0]).includes('markChangesSaved'))).toBe(true);
  });

  it('showRemoved は行のグループ化と一緒なら削除の行を出さず、開発時に警告', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const utils = setup({
      columns: [...columns.slice(0, 2), { ...columns[2]!, rowGroup: true }] as GridColumn<Row>[],
    });
    expect(utils.container.querySelector('.ssg-body-row--removed')).toBeNull();
    expect(warn.mock.calls.some((call) => String(call[0]).includes('showRemoved'))).toBe(true);
    // 件数には入る。
    expect(barParts(utils.container)[1]).toBe('removed=削除 1 行');
  });

  // 追加(1.13.0 の実アプリでの点検 RD4-02): ▲ ▼ で回った先を aria-live で読み上げる。
  it('▲ ▼ で回った先を aria-live で知らせる(変更のセル・削除の行・追加の行)', () => {
    const utils = setup();
    const live = () => utils.container.querySelector('.ssg-visually-hidden[aria-live="polite"]');
    expect(live()?.textContent).toBe('');
    const texts: string[] = [];
    for (let i = 0; i < 3; i += 1) {
      act(() => {
        utils.ref.current!.goToNextChange();
      });
      texts.push(live()?.textContent ?? '');
    }
    expect(texts).toEqual(['P1 の 単価: 変更(前: 100 円)(1 / 3)', '削除した行: P3(2 / 3)', '追加した行: P9(3 / 3)']);
  });

  // 追加(1.13.0 の実アプリでの点検 RD3-05 / RD5-07): 削除の行に着いた後の ↑ ↓ はその行から動く。
  it('削除の行に着いた後の ↓ / ↑ は、削除の行の下 / 上の行へ', () => {
    const utils = setup();
    act(() => {
      utils.ref.current!.setActiveCell({ row: 3, col: 1 });
    });
    // 0: P1 / 1: P2 / 2: 削除の行 P3 / 3: P4 / 4: P9。P4 から前へで削除の行 P3、そこから ↑ で P2。
    act(() => {
      utils.ref.current!.goToPrevChange();
    });
    expect(utils.container.querySelector('.ssg-body-row--change-target')?.getAttribute('data-row-key')).toBe('P3');
    act(() => {
      fireEvent.keyDown(utils.shell, { key: 'ArrowUp' });
    });
    expect(utils.ref.current!.getActiveCell()).toMatchObject({ row: 1, col: 1 });
    // 追加の行 P9(4 行目)から前へで削除の行 P3、そこから ↓ で P4。
    act(() => {
      utils.ref.current!.setActiveCell({ row: 4, col: 1 });
    });
    act(() => {
      utils.ref.current!.goToPrevChange();
    });
    expect(utils.container.querySelector('.ssg-body-row--change-target')?.getAttribute('data-row-key')).toBe('P3');
    act(() => {
      fireEvent.keyDown(utils.shell, { key: 'ArrowDown' });
    });
    expect(utils.ref.current!.getActiveCell()).toMatchObject({ row: 3, col: 1 });
  });

  // 追加(1.13.0 の実アプリでの点検 RD2-10): changedOnly で変更が 0 件なら「変更はありません」。
  it('changedOnly で変更が 1 つも無いときの空の表は「変更はありません」', () => {
    const utils = setup({ rows: november, trackChanges: { baseline: november, changedOnly: true } });
    expect(utils.container.querySelector('.ssg-empty-state')?.textContent).toBe('変更はありません');
  });

  // 追加(1.13.0 の実アプリでの点検 RD3-01): baseline の表でも onRowsChange の中の getChanges() は今の変更を含む。
  it('onRowsChange の中の getChanges() は、その変更を含む', () => {
    const seen: number[] = [];
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    function Probe() {
      const [rows, setRows] = useState<Row[]>(november);
      return (
        <SpreadsheetGrid
          ref={ref}
          columns={columns}
          rows={rows}
          onRowsChange={(next) => {
            seen.push(ref.current!.getChanges().cellCount);
            setRows(next);
          }}
          rowKeyGetter={(row) => row.code}
          trackChanges={{ baseline: november }}
        />
      );
    }
    const utils = render(<Probe />);
    const shell = utils.container.querySelector<HTMLElement>('.ssg-shell')!;
    act(() => {
      ref.current!.setActiveCell({ row: 0, col: 1 });
    });
    act(() => {
      fireEvent.keyDown(shell, { key: 'F2' });
    });
    act(() => {
      fireEvent.change(editorInput(utils.container)!, { target: { value: 'ボルト大' } });
      fireEvent.keyDown(editorInput(utils.container)!, { key: 'Enter' });
    });
    expect(seen).toEqual([1]);
  });

  // 追加(1.13.0 のレビュー DB-1 / DB-4・実アプリでの点検 RD4-06 / RD3-03)
  it('削除の行を出している間は行ドラッグを止め、ハンドルのツールチップで理由を言う', () => {
    const utils = setup({ enableRowDrag: true });
    const handles = Array.from(utils.container.querySelectorAll<HTMLElement>('[data-ssg-tooltip]')).map((el) =>
      el.getAttribute('data-ssg-tooltip'),
    );
    expect(handles).toContain('削除した行を表示している間は行を並び替えできません');
  });

  it('削除の行は renderCell と条件付き書式を使わず、valueFormatter の文字で描く', () => {
    const renderCell = vi.fn(({ value }: { value: unknown }) => <b>{String(value)}</b>);
    const utils = setup({
      columns: [
        columns[0]!,
        { ...columns[1]!, renderCell } as GridColumn<Row>,
        { ...columns[2]!, conditionalFormat: { chips: () => 'good' } } as GridColumn<Row>,
      ],
    });
    expect(renderCell.mock.calls.some((call) => (call[0] as { row?: Row }).row?.code === 'P3')).toBe(false);
    const removedRow = utils.container.querySelector('.ssg-body-row--removed');
    expect(removedRow?.querySelector('b')).toBeNull();
    expect(removedRow?.querySelector('.ssg-chip')).toBeNull();
    // 今の行には描く(条件付き書式が効いていることの確かめ)。
    expect(utils.container.querySelector('.ssg-body-row[data-row-key="P2"] .ssg-chip')).not.toBeNull();
    expect(utils.container.querySelector('.ssg-body-row[data-row-key="P2"] b')).not.toBeNull();
    expect(cellOf(utils.container, 'P3', 'price')?.textContent).toContain('30 円');
  });

  it('削除の行のキーの revealRow は、その行へスクロールして目印を付ける', () => {
    const utils = setup();
    act(() => {
      utils.ref.current!.revealRow('P3');
    });
    expect(utils.container.querySelector('.ssg-body-row--change-target')?.getAttribute('data-row-key')).toBe('P3');
  });

  // 追加(1.13.0 の実アプリでの点検 RD6-02): ツリーデータの表で changedOnly が効かず、全部の行が出ていた。
  it('ツリーデータの表の changedOnly は、変更のある行とその上の親だけを出す', () => {
    type Node = { id: string; parent: string | null; name: string; qty: number };
    const base: Node[] = [
      { id: 'A', parent: null, name: '親 A', qty: 0 },
      { id: 'a1', parent: 'A', name: '子 a1', qty: 1 },
      { id: 'a2', parent: 'A', name: '子 a2', qty: 2 },
      { id: 'B', parent: null, name: '親 B', qty: 0 },
      { id: 'b1', parent: 'B', name: '子 b1', qty: 3 },
      { id: 'b2', parent: 'B', name: '子 b2', qty: 4 },
    ];
    const now = base.map((row) => (row.id === 'b1' ? { ...row, qty: 30 } : row));
    const treeColumns: GridColumn<Node>[] = [
      { key: 'name', title: '名前', width: 160 },
      { key: 'qty', title: '数', width: 80, editor: { type: 'number' } },
    ];
    const { container } = render(
      <SpreadsheetGrid
        columns={treeColumns}
        rows={now}
        rowKeyGetter={(row) => row.id}
        treeData={{ getParentKey: (row) => row.parent, column: 'name' }}
        trackChanges={{ baseline: base, changedOnly: true }}
      />,
    );
    const keys = Array.from(container.querySelectorAll('.ssg-body-row[data-row-key]'))
      .filter((el) => el.querySelector('[data-ssg-col-key="qty"]') !== null)
      .map((el) => el.getAttribute('data-row-key'));
    expect(keys).toEqual(['B', 'b1']);
  });

  // 追加(1.13.0 の実アプリでの点検 RD6-01): 削除の行を戻すと、戻した行と比べ直す前の削除の行が同じキーで重なっていた。
  it('showRemoved の表の revertChanges() で同じキーの行が重ならない(入力行があっても)', () => {
    const error = vi.spyOn(console, 'error');
    const utils = setup({ newRow: true, createRow: () => ({ code: 'NEW', name: '', price: 0 }) });
    act(() => {
      utils.ref.current!.revertChanges();
    });
    const keys = Array.from(utils.container.querySelectorAll('.ssg-body-row[data-row-key]'))
      .filter((el) => el.querySelector('[data-ssg-col-key="name"]') !== null)
      .map((el) => el.getAttribute('data-row-key'));
    expect(keys).toEqual(['P1', 'P2', 'P3', 'P4', '__ssg_new_row__']);
    expect(error.mock.calls.filter((call) => String(call[0]).includes('same key'))).toEqual([]);
  });
});