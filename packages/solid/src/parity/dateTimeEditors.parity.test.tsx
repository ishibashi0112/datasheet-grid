// 追加(1.11.0 / 時刻・日時・カレンダーの日付のエディタ): React 版と Solid 版の time / datetime / date の picker: 'calendar' のエディタを
//   同じ操作で動かして、DOM(本体とポップアップ)と通知が同じかを見ます。打った文字の読み方・カレンダーの日・月と年の段・読めない
//   文字の知らせ・時刻の一覧・日時の時刻の入力欄・↑↓・Escape・セルの文字・機能が無いとき。
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { fireEvent } from '@solidjs/testing-library';
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid-core/testing';
import { expectParity, type ParityContext } from './harness';

type Row = { id: number; day: string | null; start: string | null; at: string | null; slot: string | null };

const columns = [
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

const makeRows = (): Row[] => [
  { id: 1, day: '2026-12-05', start: '09:00', at: '2026-11-20T08:00', slot: '10:00' },
  { id: 2, day: null, start: null, at: null, slot: null },
  { id: 3, day: '2026-01-31', start: '23:50', at: '2026-12-31T23:30', slot: '23:30' },
];

beforeAll(async () => {
  installJsdomLayoutStubs({ width: 900, height: 400 });
  const reactLite = (await import(/* @vite-ignore */ new URL('../../../react/src/lite.ts', import.meta.url).pathname)) as {
    preloadGridPopups: () => Promise<void>;
  };
  await reactLite.preloadGridPopups();
});
afterEach(() => {
  vi.useRealTimers();
});

const call = (ctx: ParityContext, name: string, ...args: unknown[]) =>
  (ctx.handle()[name] as unknown as (...a: unknown[]) => unknown)(...args);

const editorInput = (ctx: ParityContext): HTMLInputElement => {
  const element = ctx.container.querySelector<HTMLInputElement>('.ssg-cell-editor-input');
  if (!element) {
    throw new Error(`[${ctx.framework}] エディタがありません`);
  }
  return element;
};
const popup = () => document.querySelector<HTMLElement>('.ssg-date-editor-popover');
const openAt = async (ctx: ParityContext, row: number, col: number) => {
  await ctx.act(() => {
    call(ctx, 'setActiveCell', { row, col });
  });
  await ctx.act(() => {
    fireEvent.keyDown(ctx.shell(), { key: 'F2' });
  });
};
const typeStart = async (ctx: ParityContext, row: number, col: number, key: string) => {
  await ctx.act(() => {
    call(ctx, 'setActiveCell', { row, col });
  });
  await ctx.act(() => {
    fireEvent.keyDown(ctx.shell(), { key });
  });
};
const typeInto = async (ctx: ParityContext, value: string, target?: HTMLInputElement | null) => {
  await ctx.act(() => {
    fireEvent.input(target ?? editorInput(ctx), { target: { value } });
  });
};
const press = async (ctx: ParityContext, key: string, target?: HTMLInputElement | null) => {
  await ctx.act(() => {
    fireEvent.keyDown(target ?? editorInput(ctx), { key });
  });
};
const clickInPopup = async (ctx: ParityContext, selector: string, pick: (element: HTMLElement) => boolean = () => true) => {
  await ctx.act(() => {
    const element = Array.from(document.querySelectorAll<HTMLElement>(`.ssg-date-editor-popover ${selector}`)).find(pick);
    if (!element) {
      throw new Error(`[${ctx.framework}] ポップアップの中に ${selector} がありません`);
    }
    // pointerdown は送りません(React はポータルの中の pointerdown をシェルへ伝えて data-ssg-pointer を付ける。select の比べ方と同じ)。
    fireEvent.click(element);
  });
};
const logRows = (ctx: ParityContext, label: string) => {
  ctx.log(
    label,
    ctx.rows().map((row) => {
      const { day, start, at, slot } = row as Row;
      return { day, start, at, slot };
    }),
  );
};

// 確定した値も確かめます(両方とも同じく何もしなかったときに比べても差が出ないので)。
const rowAt = (ctx: ParityContext, index: number) => ctx.rows()[index] as Row;

const props = (overrides: Record<string, unknown> = {}) => () => ({
  rows: makeRows(),
  columns,
  rowKeyGetter: (row: Row) => row.id,
  height: 300,
  ...overrides,
});

describe('React 版と同じ時刻・日時・カレンダーの日付のエディタ', () => {
  it('カレンダーの日付: 開く・打った「12/24」・月と年の段・日を押して確定・読めない文字の知らせ', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 2, 10, 0) });
    await expectParity({
      features: ['dateTimeEditors'],
      props: props({ classNames: { popover: 'my-popover' }, theme: 'dark' }),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        await openAt(ctx, 0, 1);
        ctx.snapshot('開いた(値を選んだ入力欄とカレンダー)');
        await typeInto(ctx, '12/24');
        ctx.snapshot('「12/24」を打った(カレンダーの選んだ日が付いてくる)');
        await clickInPopup(ctx, '.ssg-dp-nav-title');
        ctx.snapshot('月の段');
        await clickInPopup(ctx, '.ssg-dp-nav-title');
        ctx.snapshot('年の段');
        await clickInPopup(ctx, '.ssg-dp-cell', (element) => element.textContent === '2027');
        await clickInPopup(ctx, '.ssg-dp-cell', (element) => element.textContent === '3月');
        ctx.snapshot('2027 年 3 月へ');
        await clickInPopup(ctx, '.ssg-dp-day', (element) => element.getAttribute('aria-label') === '2027-03-15');
        ctx.snapshot('日を押して確定');
        logRows(ctx, '日を押した後');
        expect(rowAt(ctx, 0).day).toBe('2027-03-15');
        await openAt(ctx, 1, 1);
        await typeInto(ctx, '来週');
        await press(ctx, 'Tab');
        ctx.snapshot('読めない文字の知らせ');
        expect(popup()?.querySelector('.ssg-date-editor-notice')).not.toBeNull();
        await press(ctx, 'ArrowUp');
        ctx.snapshot('読めない文字で ↑ は今日');
        await press(ctx, 'Enter');
        logRows(ctx, 'Enter の後');
        expect(rowAt(ctx, 1).day).toBe('2026-12-02');
        await typeStart(ctx, 2, 1, '1');
        ctx.snapshot('「1」から打ち始めた');
        await typeInto(ctx, '1205');
        await press(ctx, 'Enter');
        logRows(ctx, '「1205」を確定');
        expect(rowAt(ctx, 2).day).toBe('2026-12-05');
        ctx.snapshot('確定した後のセル');
      },
    });
  });

  it('時刻: 打った「930」・↑ と ↓・Escape・時刻の一覧(ハイライト・押して確定)', async () => {
    await expectParity({
      features: ['dateTimeEditors'],
      props: props(),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        await openAt(ctx, 0, 2);
        ctx.snapshot('時刻を開いた(ポップアップなし)');
        await press(ctx, 'ArrowUp');
        await press(ctx, 'ArrowUp');
        ctx.snapshot('↑ 2 回');
        await press(ctx, 'Escape');
        logRows(ctx, 'Escape の後');
        expect(rowAt(ctx, 0).start).toBe('09:00');
        await openAt(ctx, 2, 2);
        await press(ctx, 'ArrowUp');
        ctx.snapshot('23:50 の ↑(日をまたいで回る)');
        await typeInto(ctx, '930');
        await press(ctx, 'Enter');
        logRows(ctx, '「930」を確定');
        expect(rowAt(ctx, 2).start).toBe('09:30');
        await openAt(ctx, 0, 4);
        ctx.snapshot('時刻の一覧を開いた');
        await press(ctx, 'ArrowDown');
        ctx.snapshot('一覧で ↓');
        await clickInPopup(ctx, '.ssg-select-editor-option', (element) => element.textContent === '11:00');
        logRows(ctx, '一覧の時刻を押した');
        expect(rowAt(ctx, 0).slot).toBe('11:00');
        ctx.snapshot('一覧で確定した後');
        await openAt(ctx, 1, 4);
        ctx.snapshot('空の一覧(今の時刻の近くを見せる)');
        await typeInto(ctx, '25:00');
        await press(ctx, 'Enter');
        ctx.snapshot('読めない時刻の知らせ(一覧の上)');
      },
    });
  });

  it('日時: セルの文字・時刻だけ打つ・日を押して日付だけ変える・時刻の入力欄・日付だけ打つと defaultTime', async () => {
    await expectParity({
      features: ['dateTimeEditors'],
      props: props(),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        ctx.snapshot('日時のセル');
        await openAt(ctx, 0, 3);
        ctx.snapshot('日時を開いた(カレンダーと時刻の入力欄)');
        await typeInto(ctx, '13:15');
        await clickInPopup(ctx, '.ssg-dp-day', (element) => element.getAttribute('aria-label') === '2026-11-25');
        ctx.snapshot('時刻を打って日を押した(編集を続ける)');
        const time = () => document.querySelector<HTMLInputElement>('.ssg-date-editor-time-input');
        await ctx.act(() => {
          time()?.focus();
          fireEvent.blur(editorInput(ctx), { relatedTarget: time() });
        });
        await typeInto(ctx, '1745', time());
        ctx.snapshot('時刻の入力欄に「1745」');
        await press(ctx, 'ArrowUp', time());
        ctx.snapshot('時刻の入力欄で ↑(step 30)');
        await press(ctx, 'Enter', time());
        logRows(ctx, '時刻の入力欄で Enter');
        expect(rowAt(ctx, 0).at).toBe('2026-11-25T18:00');
        await openAt(ctx, 1, 3);
        await typeInto(ctx, '2026/12/5');
        await press(ctx, 'Enter');
        logRows(ctx, '日付だけ打った');
        expect(rowAt(ctx, 1).at).toBe('2026-12-05T09:00');
        ctx.snapshot('確定した後のセル');
      },
    });
  });

  it('機能が無いとき: time / datetime は文字の入力欄、calendar の date はブラウザの日付の入力欄', async () => {
    await expectParity({
      features: [],
      allowMissingFeatures: true,
      props: props(),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        await openAt(ctx, 0, 1);
        ctx.snapshot('calendar の date');
        await press(ctx, 'Escape');
        await openAt(ctx, 0, 3);
        ctx.snapshot('datetime(文字の入力欄)');
        await typeInto(ctx, '2026/11/21 7:05');
        await press(ctx, 'Enter');
        logRows(ctx, '文字の入力欄で確定');
        expect(rowAt(ctx, 0).at).toBe('2026-11-21T07:05');
        if (popup()) {
          throw new Error(`[${ctx.framework}] 機能が無いのにポップアップがあります`);
        }
      },
    });
  });
});
