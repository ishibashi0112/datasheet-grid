// 追加(1.11.0 / 時刻・日時・カレンダーの日付のエディタ): time / datetime / date の picker: 'calendar' のエディタを、グリッドの中で
//   開いて確定するまで固定します(打った文字の読み方・Enter と Tab・読めない文字の知らせ・カレンダーの日・時刻の一覧・日時の時刻の
//   入力欄・Escape・セルとコピーの文字・/lite で機能が無いとき)。
// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import { render, cleanup, act, fireEvent, screen, within } from '@testing-library/react';
import { createRef, useEffect, useState } from 'react';
import type { Ref } from 'react';
import { SpreadsheetGrid } from './SpreadsheetGrid';
import { createSpreadsheetGrid } from './createSpreadsheetGrid';
import { installJsdomLayoutStubs } from './testing';
import type { GridColumn, SpreadsheetGridHandle } from './model/gridTypes';

let restore: () => void;
beforeAll(() => {
  restore = installJsdomLayoutStubs();
});
afterAll(() => {
  restore();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

type Row = { id: number; day: string | null; start: string | null; at: string | null; slot: string | null };

const columns: GridColumn<Row>[] = [
  { key: 'id', title: 'ID', width: 60 },
  { key: 'day', title: '日付', width: 120, editable: true, editor: { type: 'date', picker: 'calendar' } },
  { key: 'start', title: '始業', width: 90, editable: true, editor: { type: 'time' } },
  {
    key: 'at',
    title: '確認',
    width: 160,
    editable: true,
    editor: { type: 'datetime', defaultTime: '09:00', timeInput: true, step: 30 },
  },
  { key: 'slot', title: '枠', width: 90, editable: true, editor: { type: 'time', picker: 'list', step: 30 } },
];

const initialRows: Row[] = [
  { id: 1, day: '2026-12-05', start: '09:00', at: '2026-11-20T08:00', slot: '10:00' },
  { id: 2, day: null, start: null, at: null, slot: null },
];

let currentRows: Row[] = [];

function Harness({ gridRef, Grid = SpreadsheetGrid }: { gridRef: Ref<SpreadsheetGridHandle<Row>>; Grid?: typeof SpreadsheetGrid }) {
  const [rows, setRows] = useState<Row[]>(initialRows);
  useEffect(() => {
    currentRows = rows;
  }, [rows]);
  return <Grid ref={gridRef} columns={columns} rows={rows} onRowsChange={setRows} rowKeyGetter={(row) => row.id} />;
}

const setup = (Grid?: typeof SpreadsheetGrid) => {
  const ref = createRef<SpreadsheetGridHandle<Row>>();
  const utils = render(<Harness gridRef={ref} Grid={Grid} />);
  const shell = utils.container.querySelector<HTMLElement>('.ssg-shell')!;
  const select = (row: number, col: number) => {
    act(() => {
      ref.current?.setActiveCell({ row, col });
    });
  };
  const openAt = (row: number, col: number) => {
    select(row, col);
    fireEvent.keyDown(shell, { key: 'F2' });
    return utils.container.querySelector<HTMLInputElement>('.ssg-cell-editor-input');
  };
  const popup = () => document.querySelector<HTMLElement>('.ssg-date-editor-popover');
  const cellText = (row: number, key: string) =>
    utils.container.querySelector<HTMLElement>(`.ssg-body-row[data-row-index="${row}"] .ssg-body-cell[data-ssg-col-key="${key}"]`)
      ?.textContent;
  return { ...utils, ref, shell, select, openAt, popup, cellText };
};

describe('カレンダーの日付(date の picker: calendar)', () => {
  it('文字の入力欄とカレンダーで開き、打った「12/24」を今年の日付で確定する', () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 2, 10, 0) });
    const { openAt, popup } = setup();
    const input = openAt(0, 1)!;
    expect(input.type).toBe('text');
    expect(input.value).toBe('2026-12-05');
    expect(input.getAttribute('aria-haspopup')).toBe('dialog');
    const calendar = popup()!;
    expect(calendar.getAttribute('role')).toBe('dialog');
    expect(calendar.getAttribute('aria-label')).toBe('日付 のカレンダー');
    expect(calendar.querySelector('.ssg-dp-day--selected')?.getAttribute('aria-label')).toBe('2026-12-05');
    fireEvent.change(input, { target: { value: '12/24' } });
    expect(popup()!.querySelector('.ssg-dp-day--selected')?.getAttribute('aria-label')).toBe('2026-12-24');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(currentRows[0]?.day).toBe('2026-12-24');
    expect(popup()).toBeNull();
  });

  it('日を押すと確定し、読めない文字は知らせをカレンダーに出して編集を続ける', () => {
    const { openAt, popup } = setup();
    const input = openAt(1, 1)!;
    fireEvent.change(input, { target: { value: '来週' } });
    fireEvent.keyDown(input, { key: 'Tab' });
    expect(popup()!.querySelector('.ssg-date-editor-notice')?.textContent).toBe('日付で入力してください(例: 2026/3/15)');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(currentRows[1]?.day).toBeNull();
    const day = Array.from(popup()!.querySelectorAll<HTMLElement>('.ssg-dp-day')).find(
      (button) => button.getAttribute('aria-label')?.endsWith('-15') && !button.classList.contains('ssg-dp-day--out'),
    )!;
    fireEvent.click(day);
    expect(currentRows[1]?.day).toBe(day.getAttribute('aria-label'));
  });
});

// 追加(1.11.0 の実アプリの点検 ED6-05): ガイド testing の書き方(installJsdomLayoutStubs のもとで role と名前で取れる)。
describe('テストでの取り方', () => {
  it('カレンダー・日のボタン・timeInput の時刻の欄・時刻の一覧を role と名前で取れる', () => {
    const { openAt } = setup();
    openAt(0, 1);
    const calendar = screen.getByRole('dialog', { name: '日付 のカレンダー' });
    expect(within(calendar).getByRole('button', { name: '2026-12-05' })).toBeTruthy();
    fireEvent.keyDown(screen.getByRole('combobox', { name: '日付 を編集' }), { key: 'Escape' });
    openAt(0, 3);
    expect(within(screen.getByRole('dialog', { name: '確認 のカレンダー' })).getByRole('textbox', { name: '時刻' })).toBeTruthy();
    fireEvent.keyDown(screen.getByRole('combobox', { name: '確認 を編集' }), { key: 'Escape' });
    openAt(0, 4);
    expect(within(screen.getByRole('listbox', { name: '枠 の時刻' })).getAllByRole('option').length).toBeGreaterThan(0);
  });
});

describe('時刻(time)', () => {
  it('「930」を 09:30 で確定、↑ は 15 分後、Escape は取り消し', () => {
    const { openAt, cellText } = setup();
    const input = openAt(0, 2)!;
    expect(input.value).toBe('09:00');
    expect(document.querySelector('.ssg-date-editor-popover')).toBeNull();
    fireEvent.keyDown(input, { key: 'ArrowUp' });
    expect(input.value).toBe('09:15');
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(currentRows[0]?.start).toBe('09:00');
    const again = openAt(0, 2)!;
    fireEvent.change(again, { target: { value: '930' } });
    fireEvent.keyDown(again, { key: 'Enter' });
    expect(currentRows[0]?.start).toBe('09:30');
    expect(cellText(0, 'start')).toBe('09:30');
  });

  it("時刻の一覧(picker: 'list'): step 分ごと、今の時刻がハイライト、押すと確定", () => {
    const { openAt, popup } = setup();
    const input = openAt(0, 4)!;
    expect(input.getAttribute('aria-haspopup')).toBe('listbox');
    const list = popup()!.querySelector('[role="listbox"]')!;
    expect(list.getAttribute('aria-label')).toBe('枠 の時刻');
    const highlighted = list.querySelector('.ssg-select-editor-option--highlighted');
    expect(highlighted?.textContent).toBe('10:00');
    expect(input.getAttribute('aria-activedescendant')).toBe(highlighted?.id);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(popup()!.querySelector('.ssg-select-editor-option--highlighted')?.textContent).toBe('10:30');
    const option = Array.from(popup()!.querySelectorAll<HTMLElement>('.ssg-select-editor-option')).find(
      (element) => element.textContent === '11:00',
    )!;
    fireEvent.click(option);
    expect(currentRows[0]?.slot).toBe('11:00');
  });
});

describe('日時(datetime)', () => {
  it('セルとコピーは「YYYY-MM-DD HH:mm」、時刻だけ打つと日付はセルのまま、日を押すと日付だけ変えて続ける', () => {
    const { openAt, popup, cellText } = setup();
    expect(cellText(0, 'at')).toBe('2026-11-20 08:00');
    const input = openAt(0, 3)!;
    expect(input.value).toBe('2026-11-20 08:00');
    fireEvent.change(input, { target: { value: '13:15' } });
    const day = Array.from(popup()!.querySelectorAll<HTMLElement>('.ssg-dp-day')).find(
      (button) => button.getAttribute('aria-label') === '2026-11-25',
    )!;
    fireEvent.click(day);
    expect(input.value).toBe('2026-11-25 13:15');
    expect(currentRows[0]?.at).toBe('2026-11-20T08:00');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(currentRows[0]?.at).toBe('2026-11-25T13:15');
  });

  it('カレンダーの下の時刻の入力欄(timeInput): 打つと入力欄の時刻も変わり、↑ は step 分後、Enter で確定', () => {
    const { openAt, popup } = setup();
    const input = openAt(0, 3)!;
    const time = popup()!.querySelector<HTMLInputElement>('.ssg-date-editor-time-input')!;
    expect(time.value).toBe('08:00');
    act(() => {
      time.focus();
    });
    fireEvent.blur(input, { relatedTarget: time });
    expect(popup()).not.toBeNull();
    fireEvent.change(time, { target: { value: '1745' } });
    expect(input.value).toBe('2026-11-20 17:45');
    fireEvent.keyDown(time, { key: 'ArrowUp' });
    expect(time.value).toBe('18:00');
    fireEvent.keyDown(time, { key: 'Enter' });
    expect(currentRows[0]?.at).toBe('2026-11-20T18:00');
  });

  it('日付だけ打つと defaultTime、貼り付けも同じ形へそろえる', () => {
    const { openAt, ref, shell } = setup();
    const input = openAt(1, 3)!;
    fireEvent.change(input, { target: { value: '2026/12/5' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(currentRows[1]?.at).toBe('2026-12-05T09:00');
    act(() => {
      ref.current?.setActiveCell({ row: 1, col: 2 });
    });
    fireEvent.paste(shell, { clipboardData: { getData: () => '9:30\t2026/12/6 18:00' } });
    expect(currentRows[1]?.start).toBe('09:30');
    expect(currentRows[1]?.at).toBe('2026-12-06T18:00');
  });
});

describe('/lite で dateTimeEditors の機能が無いとき', () => {
  it('time / datetime は文字の入力欄、calendar の date はブラウザの日付の入力欄', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const LiteGrid = createSpreadsheetGrid({ features: {} }) as unknown as typeof SpreadsheetGrid;
    const { openAt } = setup(LiteGrid);
    expect(openAt(0, 1)!.type).toBe('date');
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    const time = openAt(0, 2)!;
    expect(time.type).toBe('text');
    expect(document.querySelector('.ssg-date-editor-popover')).toBeNull();
    fireEvent.change(time, { target: { value: '9:30' } });
    fireEvent.keyDown(time, { key: 'Enter' });
    expect(currentRows[0]?.start).toBe('09:30');
    expect(warn.mock.calls.some((call) => String(call[0]).includes('dateTimeEditors'))).toBe(true);
    warn.mockRestore();
  });
});
