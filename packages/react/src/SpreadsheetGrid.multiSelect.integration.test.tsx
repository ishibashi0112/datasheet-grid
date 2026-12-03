// 追加(1.11.0 / 複数選択): select エディタの `multiple: true` を、グリッドの中で開いて確定するまで固定します(セルのチップ・
//   一覧の印・Space / Enter / Escape・候補を押しても確定しない・検索のある列の Space・フォーカスが外れたら確定・コピーと貼り付け・
//   何も変えない確定・列フィルターとグローバルフィルター・英語の区切り・/lite で機能が無いとき・開発時の警告)。
// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import { render, cleanup, act, fireEvent, screen } from '@testing-library/react';
import { createRef, useEffect, useState } from 'react';
import type { Ref } from 'react';
import { SpreadsheetGrid } from './SpreadsheetGrid';
import { createSpreadsheetGrid } from './createSpreadsheetGrid';
import { localeTextEn } from './locales/en';
import { installJsdomLayoutStubs } from './testing';
import type { GridColumn, SpreadsheetGridHandle, SpreadsheetGridProps } from './model/gridTypes';

let restore: () => void;
let writeText: ReturnType<typeof vi.fn>;
beforeAll(() => {
  restore = installJsdomLayoutStubs();
  writeText = vi.fn(() => Promise.resolve());
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
});
afterAll(() => {
  restore();
});
afterEach(() => {
  cleanup();
  writeText.mockClear();
});

type Row = { id: number; skills: string[] | null; tags: string[] | null };

const SKILLS = [
  { value: 'ts', label: 'TypeScript' },
  { value: 'go', label: 'Go' },
  { value: 'rs', label: 'Rust' },
];

const baseColumns: GridColumn<Row>[] = [
  { key: 'id', title: 'ID', width: 60 },
  { key: 'skills', title: 'スキル', width: 200, editable: true, filterType: 'set', editor: { type: 'select', multiple: true, options: SKILLS } },
  {
    key: 'tags',
    title: 'タグ',
    width: 200,
    editable: true,
    editor: { type: 'select', multiple: true, search: true, options: SKILLS },
  },
];

const initialRows: Row[] = [
  { id: 1, skills: ['rs', 'ts'], tags: [] },
  { id: 2, skills: null, tags: ['go'] },
  { id: 3, skills: ['go'], tags: null },
];

let currentRows: Row[] = [];
let changes = 0;

function Harness({
  gridRef,
  Grid = SpreadsheetGrid,
  extra,
  columns = baseColumns,
}: {
  gridRef: Ref<SpreadsheetGridHandle<Row>>;
  Grid?: typeof SpreadsheetGrid;
  extra?: Partial<SpreadsheetGridProps<Row>> | undefined;
  columns?: GridColumn<Row>[] | undefined;
}) {
  const [rows, setRows] = useState<Row[]>(initialRows);
  useEffect(() => {
    currentRows = rows;
  }, [rows]);
  return (
    <Grid
      ref={gridRef}
      columns={columns}
      rows={rows}
      onRowsChange={(next) => {
        changes += 1;
        setRows(next);
      }}
      rowKeyGetter={(row) => row.id}
      {...extra}
    />
  );
}

const setup = (options: { Grid?: typeof SpreadsheetGrid; extra?: Partial<SpreadsheetGridProps<Row>>; columns?: GridColumn<Row>[] } = {}) => {
  changes = 0;
  const ref = createRef<SpreadsheetGridHandle<Row>>();
  const utils = render(<Harness gridRef={ref} Grid={options.Grid} extra={options.extra} columns={options.columns} />);
  const shell = utils.container.querySelector<HTMLElement>('.ssg-shell')!;
  const select = (row: number, col: number) => {
    act(() => {
      ref.current?.setActiveCell({ row, col });
    });
  };
  const openAt = (row: number, col: number) => {
    select(row, col);
    fireEvent.keyDown(shell, { key: 'F2' });
    return utils.container.querySelector<HTMLElement>('.ssg-cell-editor-input');
  };
  const popup = () => document.querySelector<HTMLElement>('.ssg-select-editor-popover--multi');
  const optionsIn = () => Array.from(popup()?.querySelectorAll<HTMLElement>('.ssg-select-editor-option') ?? []);
  const checked = () => optionsIn().filter((option) => option.getAttribute('aria-selected') === 'true').map((option) => option.textContent);
  const cell = (row: number, key: string) =>
    utils.container.querySelector<HTMLElement>(`.ssg-body-row[data-row-index="${row}"] .ssg-body-cell[data-ssg-col-key="${key}"]`);
  const copy = async () => {
    await act(async () => {
      fireEvent.keyDown(shell, { key: 'c', ctrlKey: true });
      await Promise.resolve();
    });
    return writeText.mock.calls[writeText.mock.calls.length - 1]?.[0] as string | undefined;
  };
  return { ...utils, ref, shell, select, openAt, popup, optionsIn, checked, cell, copy };
};

describe('セル', () => {
  it('選んだ値の名前を候補の順にチップで並べ、ツールチップの文字は「、」でつなぐ。空のセルにはチップが無い', () => {
    const { cell } = setup();
    const chips = cell(0, 'skills')!.querySelector('.ssg-multi-select-chips')!;
    expect(Array.from(chips.querySelectorAll('.ssg-multi-select-chip')).map((chip) => chip.textContent)).toEqual([
      'TypeScript',
      'Rust',
    ]);
    expect(chips.getAttribute('data-ssg-tooltip-overflow')).toBe('TypeScript、Rust');
    expect(cell(1, 'skills')!.querySelector('.ssg-multi-select-chips')).toBeNull();
  });

  // 追加(1.11.0 の実アプリの点検 ED6-05): installJsdomLayoutStubs のもとでも一覧は隠れない(getByRole で取れる)。
  it('jsdom のスタブのもとでも一覧を role で取れる', () => {
    const { openAt } = setup();
    openAt(0, 1);
    expect(document.querySelector('.ssg-select-editor-popover--multi')?.contains(screen.getByRole('listbox'))).toBe(true);
  });

  // 追加(1.11.0 の実アプリの点検 ED6-02)
  it('固定行のセルも本体と同じチップで描く', () => {
    const { container } = setup({ extra: { pinnedTopRows: [{ id: 99, skills: ['go', 'ts'], tags: null }] } });
    const pinned = container.querySelector<HTMLElement>('.ssg-pinned-rows--top .ssg-body-cell[data-ssg-col-key="skills"]')!;
    expect(Array.from(pinned.querySelectorAll('.ssg-multi-select-chip')).map((chip) => chip.textContent)).toEqual([
      'TypeScript',
      'Go',
    ]);
  });
});

describe('検索の無い列', () => {
  it('一覧に印、↓ と Space で印を切り替え、候補を押しても確定しない、Enter で候補の順の配列を確定', () => {
    const { openAt, popup, optionsIn, checked } = setup();
    const box = openAt(0, 1)!;
    expect(box.classList.contains('ssg-cell-editor-input--multi')).toBe(true);
    expect(box.getAttribute('role')).toBe('combobox');
    expect(document.activeElement).toBe(box);
    const list = popup()!.querySelector('[role="listbox"]')!;
    expect(list.getAttribute('aria-multiselectable')).toBe('true');
    expect(checked()).toEqual(['TypeScript', 'Rust']);
    fireEvent.keyDown(box, { key: 'ArrowDown' });
    fireEvent.keyDown(box, { key: ' ' });
    expect(checked()).toEqual(['TypeScript', 'Go', 'Rust']);
    fireEvent.click(optionsIn()[0]!);
    expect(checked()).toEqual(['Go', 'Rust']);
    expect(currentRows[0]?.skills).toEqual(['rs', 'ts']);
    expect(popup()!.querySelector('.ssg-multi-select-hint')?.textContent).toBe('Space で選ぶ、Enter で確定、Esc で取り消し');
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(currentRows[0]?.skills).toEqual(['go', 'rs']);
    expect(popup()).toBeNull();
  });

  it('検査で拒まれた知らせは一覧の下(操作の説明の所)に出し、印を変えると消える(1.11.0 / レビュー EB-4)', () => {
    const columns = baseColumns.map((column) =>
      column.key === 'skills'
        ? {
            ...column,
            validationMode: 'reject' as const,
            validate: (value: unknown) => (Array.isArray(value) && value.length <= 2) || '2 つまでにしてください',
          }
        : column,
    );
    // (セルの下の吹き出しを出さないことは、セルの位置が測れる実ブラウザのハーネス t-editors で見る。)
    const { openAt, popup } = setup({ columns });
    const box = openAt(0, 1)!;
    fireEvent.keyDown(box, { key: 'ArrowDown' });
    fireEvent.keyDown(box, { key: ' ' });
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(currentRows[0]?.skills).toEqual(['rs', 'ts']);
    const notice = popup()!.querySelector('.ssg-multi-select-hint--error');
    expect(notice?.textContent).toBe('2 つまでにしてください');
    expect(notice?.getAttribute('role')).toBe('alert');
    fireEvent.keyDown(box, { key: ' ' });
    expect(popup()!.querySelector('.ssg-multi-select-hint--error')).toBeNull();
    expect(popup()!.querySelector('.ssg-multi-select-hint')?.textContent).toBe('Space で選ぶ、Enter で確定、Esc で取り消し');
  });

  it('Escape は取り消し、何も変えない Enter は書かない', () => {
    const { openAt } = setup();
    const box = openAt(0, 1)!;
    fireEvent.keyDown(box, { key: ' ' });
    fireEvent.keyDown(box, { key: 'Escape' });
    expect(currentRows[0]?.skills).toEqual(['rs', 'ts']);
    const again = openAt(0, 1)!;
    fireEvent.keyDown(again, { key: 'Enter' });
    expect(changes).toBe(0);
  });

  it('フォーカスが外れたら確定する', () => {
    const { openAt } = setup();
    const box = openAt(1, 1)!;
    fireEvent.keyDown(box, { key: ' ' });
    fireEvent.blur(box, { relatedTarget: document.body });
    expect(currentRows[1]?.skills).toEqual(['ts']);
  });

  it('チップの × で外し、Backspace で最後の値を外す', () => {
    const { openAt } = setup();
    const box = openAt(0, 1)!;
    const remove = box.querySelector<HTMLElement>('.ssg-multi-select-chip-remove')!;
    expect(remove.getAttribute('aria-label')).toBe('TypeScript');
    fireEvent.click(remove);
    expect(Array.from(box.querySelectorAll('.ssg-multi-select-chip-label')).map((chip) => chip.textContent)).toEqual(['Rust']);
    fireEvent.keyDown(box, { key: 'Backspace' });
    expect(box.querySelector('.ssg-multi-select-chip')).toBeNull();
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(currentRows[0]?.skills).toEqual([]);
  });
});

describe('検索のある列', () => {
  it('打って絞り、打った後の Space は文字、↓ の後の Space は印。打った文字は書かない', () => {
    const { openAt, optionsIn, checked } = setup();
    const box = openAt(1, 2)!;
    const input = box.querySelector<HTMLInputElement>('.ssg-multi-select-editor-search')!;
    expect(document.activeElement).toBe(input);
    expect(input.getAttribute('role')).toBe('combobox');
    fireEvent.change(input, { target: { value: 'r' } });
    expect(optionsIn().map((option) => option.textContent)).toEqual(['Rust', 'TypeScript']);
    const space = fireEvent.keyDown(input, { key: ' ' });
    expect(space).toBe(true);
    expect(checked()).toEqual([]);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: ' ' });
    expect(checked()).toEqual(['TypeScript']);
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(currentRows[1]?.tags).toEqual(['ts', 'go']);
  });

  it('印字キーで開くと、その文字で絞った状態から', () => {
    const { select, shell, optionsIn } = setup();
    select(0, 2);
    fireEvent.keyDown(shell, { key: 'g' });
    const input = document.querySelector<HTMLInputElement>('.ssg-multi-select-editor-search')!;
    expect(input.value).toBe('g');
    expect(optionsIn().map((option) => option.textContent)).toEqual(['Go']);
  });
});

describe('コピー・貼り付け・フィルター', () => {
  it('コピーは値を「、」でつなぎ、貼り付けは名前でも値でも読んで候補の順に', async () => {
    const { select, shell, copy } = setup();
    select(0, 1);
    expect(await copy()).toBe('ts、rs');
    select(1, 1);
    fireEvent.paste(shell, { clipboardData: { getData: () => 'Rust、go' } });
    expect(currentRows[1]?.skills).toEqual(['go', 'rs']);
  });

  it('値の一覧の条件は「どれかを含む」行、グローバルフィルターは名前に当たる', () => {
    const { ref, container } = setup();
    const ids = () =>
      Array.from(
        new Set(
          Array.from(container.querySelectorAll<HTMLElement>('.ssg-body-cell[data-ssg-col-key="id"]')).map((element) => element.textContent),
        ),
      );
    act(() => {
      ref.current?.applyState({ filters: { columnFilters: { skills: { kind: 'set', values: ['go', 'ts'] } } } });
    });
    expect(ids()).toEqual(['1', '3']);
    act(() => {
      ref.current?.applyState({ filters: { globalText: 'rust', columnFilters: {} } });
    });
    expect(ids()).toEqual(['1']);
  });

  it('英語の文言では区切りが「, 」', async () => {
    const { cell, select, copy } = setup({ extra: { localeText: localeTextEn } });
    expect(cell(0, 'skills')!.querySelector('.ssg-multi-select-chips')?.getAttribute('data-ssg-tooltip-overflow')).toBe(
      'TypeScript, Rust',
    );
    select(0, 1);
    expect(await copy()).toBe('ts, rs');
  });
});

describe('/lite で multiSelect の機能が無いとき・開発時の警告', () => {
  it('文字の入力欄で開き、区切りの文字で書ける(機能を名指しして警告)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const LiteGrid = createSpreadsheetGrid({ features: {} }) as unknown as typeof SpreadsheetGrid;
    const { openAt, cell } = setup({ Grid: LiteGrid });
    expect(cell(0, 'skills')!.querySelector('.ssg-multi-select-chips')).toBeNull();
    expect(cell(0, 'skills')!.textContent).toBe('TypeScript、Rust');
    const input = openAt(1, 1) as HTMLInputElement;
    expect(input.tagName).toBe('INPUT');
    fireEvent.change(input, { target: { value: 'Go、Rust' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(currentRows[1]?.skills).toEqual(['go', 'rs']);
    expect(warn.mock.calls.some((call) => String(call[0]).includes('multiSelect'))).toBe(true);
    warn.mockRestore();
  });

  it('allowFreeText / fillRow / rowGroup は使えないことを 1 回だけ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const columns: GridColumn<Row>[] = [
      ...baseColumns.slice(0, 1),
      { ...baseColumns[1]!, editor: { type: 'select', multiple: true, options: SKILLS, allowFreeText: true } },
    ];
    const { rerender, ref } = setup({ columns });
    rerender(<Harness gridRef={ref} columns={[...columns]} />);
    const hits = warn.mock.calls.filter((call) => String(call[0]).includes('allowFreeText'));
    expect(hits).toHaveLength(1);
    warn.mockRestore();
  });
});