// 追加(1.11.0 / 複数選択): React 版と Solid 版の select エディタの `multiple: true` を同じ操作で動かして、DOM(本体とポップアップ)と
//   通知が同じかを見ます。セルのチップ・一覧の印・Space / Enter / Escape・候補を押す・チップの × と Backspace・検索のある列の Space・
//   打ち始め・フォーカスが外れたら確定・貼り付け・英語の区切り・機能が無いとき。
import { beforeAll, describe, expect, it } from 'vitest';
import { fireEvent } from '@solidjs/testing-library';
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid-core/testing';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid-core';
import { expectParity, type ParityContext } from './harness';

type Row = { id: number; skills: string[] | null; tags: string[] | null };

const SKILLS = [
  { value: 'ts', label: 'TypeScript' },
  { value: 'go', label: 'Go' },
  { value: 'rs', label: 'Rust', description: '速い' },
  { value: 'py', label: 'Python' },
];

const columns = [
  { key: 'id', title: 'ID', width: 60 },
  { key: 'skills', title: 'スキル', width: 220, editable: true, editor: { type: 'select', multiple: true, options: SKILLS } },
  {
    key: 'tags',
    title: 'タグ',
    width: 90,
    editable: true,
    align: 'right',
    editor: { type: 'select', multiple: true, search: true, options: SKILLS },
  },
];

const makeRows = (): Row[] => [
  { id: 1, skills: ['rs', 'ts'], tags: ['ts', 'go', 'rs'] },
  { id: 2, skills: null, tags: [] },
  { id: 3, skills: ['zz'], tags: null },
];

beforeAll(async () => {
  installJsdomLayoutStubs({ width: 900, height: 400 });
  const reactLite = (await import(/* @vite-ignore */ new URL('../../../react/src/lite.ts', import.meta.url).pathname)) as {
    preloadGridPopups: () => Promise<void>;
  };
  await reactLite.preloadGridPopups();
});

const call = (ctx: ParityContext, name: string, ...args: unknown[]) =>
  (ctx.handle()[name] as unknown as (...a: unknown[]) => unknown)(...args);

const editorBox = (ctx: ParityContext): HTMLElement => {
  const element = ctx.container.querySelector<HTMLElement>('.ssg-cell-editor-input');
  if (!element) {
    throw new Error(`[${ctx.framework}] エディタがありません`);
  }
  return element;
};
// 検索のある列は中の入力欄、無い列は箱がキーを受けます。
const keyTarget = (ctx: ParityContext): HTMLElement =>
  editorBox(ctx).querySelector<HTMLInputElement>('.ssg-multi-select-editor-search') ?? editorBox(ctx);
const select = async (ctx: ParityContext, row: number, col: number) => {
  await ctx.act(() => {
    call(ctx, 'setActiveCell', { row, col });
  });
};
const openAt = async (ctx: ParityContext, row: number, col: number) => {
  await select(ctx, row, col);
  await ctx.act(() => {
    fireEvent.keyDown(ctx.shell(), { key: 'F2' });
  });
};
const press = async (ctx: ParityContext, key: string) => {
  await ctx.act(() => {
    fireEvent.keyDown(keyTarget(ctx), { key });
  });
};
const typeInto = async (ctx: ParityContext, value: string) => {
  await ctx.act(() => {
    fireEvent.input(keyTarget(ctx), { target: { value } });
  });
};
const clickOption = async (ctx: ParityContext, label: string) => {
  await ctx.act(() => {
    const element = Array.from(document.querySelectorAll<HTMLElement>('.ssg-select-editor-popover--multi .ssg-select-editor-option')).find(
      (option) => option.querySelector('.ssg-select-editor-option-label')?.textContent === label,
    );
    if (!element) {
      throw new Error(`[${ctx.framework}] 候補 ${label} がありません`);
    }
    // pointerdown は送りません(React はポータルの中の pointerdown をシェルへ伝えて data-ssg-pointer を付ける。select の比べ方と同じ)。
    fireEvent.click(element);
  });
};
const logRows = (ctx: ParityContext, label: string) => {
  ctx.log(
    label,
    ctx.rows().map((row) => {
      const { skills, tags } = row as Row;
      return { skills, tags };
    }),
  );
};
const rowAt = (ctx: ParityContext, index: number) => ctx.rows()[index] as Row;

const props = (overrides: Record<string, unknown> = {}) => () => ({
  rows: makeRows(),
  columns,
  rowKeyGetter: (row: Row) => row.id,
  height: 300,
  ...overrides,
});

describe('React 版と同じ複数選択', () => {
  it('検索の無い列: セルのチップ・開く・↓ と Space・候補を押す・× と Backspace・Enter・Escape・何も変えない確定', async () => {
    await expectParity({
      features: ['multiSelect'],
      props: props({ classNames: { popover: 'my-popover' }, theme: 'dark' }),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        ctx.snapshot('セルのチップ(候補の順・候補に無い値はそのまま)');
        await openAt(ctx, 0, 1);
        ctx.snapshot('開いた(印とハイライト)');
        await press(ctx, 'ArrowDown');
        await press(ctx, ' ');
        ctx.snapshot('↓ と Space で Go に印');
        await clickOption(ctx, 'TypeScript');
        ctx.snapshot('TypeScript を押した(確定しない)');
        await ctx.act(() => {
          const remove = editorBox(ctx).querySelector<HTMLElement>('.ssg-multi-select-chip-remove');
          if (!remove) {
            throw new Error(`[${ctx.framework}] × がありません`);
          }
          fireEvent.click(remove);
        });
        ctx.snapshot('チップの × で外した');
        await press(ctx, 'Backspace');
        ctx.snapshot('Backspace で最後の値を外した');
        await press(ctx, 'End');
        await press(ctx, ' ');
        await press(ctx, 'Enter');
        logRows(ctx, 'Enter で確定');
        expect(rowAt(ctx, 0).skills).toEqual(['py']);
        ctx.snapshot('確定した後のセル');
        await openAt(ctx, 1, 1);
        await press(ctx, ' ');
        await press(ctx, 'Escape');
        logRows(ctx, 'Escape の後');
        expect(rowAt(ctx, 1).skills).toBeNull();
        await openAt(ctx, 2, 1);
        ctx.snapshot('候補に無い値の列を開いた');
        await press(ctx, 'Enter');
        logRows(ctx, '何も変えない Enter');
        expect(rowAt(ctx, 2).skills).toEqual(['zz']);
      },
    });
  });

  it('検索のある列: 狭いセルのチップ・打って絞る・打った後の Space は文字・↓ の後は印・打ち始め・フォーカスが外れたら確定', async () => {
    await expectParity({
      features: ['multiSelect'],
      props: props(),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        ctx.snapshot('狭いセルのチップ(右寄せ)');
        await openAt(ctx, 1, 2);
        ctx.snapshot('検索のある列を開いた');
        await typeInto(ctx, 'r');
        ctx.snapshot('「r」で絞った');
        await press(ctx, ' ');
        ctx.snapshot('打った後の Space(印は変わらない)');
        await press(ctx, 'ArrowDown');
        await press(ctx, ' ');
        ctx.snapshot('↓ の後の Space で印');
        await press(ctx, 'Enter');
        logRows(ctx, 'Enter で確定');
        expect(rowAt(ctx, 1).tags).toEqual(['ts']);
        await select(ctx, 2, 2);
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'p' });
        });
        ctx.snapshot('「p」から打ち始めた');
        await clickOption(ctx, 'Python');
        await ctx.act(() => {
          (keyTarget(ctx) as HTMLInputElement).blur();
        });
        logRows(ctx, 'フォーカスが外れた');
        expect(rowAt(ctx, 2).tags).toEqual(['py']);
        ctx.snapshot('フォーカスが外れて確定した後');
      },
    });
  });

  it('貼り付けと英語の区切り', async () => {
    await expectParity({
      features: ['multiSelect'],
      props: props({ localeText: localeTextEn }),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        ctx.snapshot('英語のチップ');
        await select(ctx, 1, 1);
        await ctx.act(() => {
          fireEvent.paste(ctx.shell(), { clipboardData: { getData: () => 'Rust, ts\tGo' } });
        });
        logRows(ctx, '貼り付けた');
        expect(rowAt(ctx, 1).skills).toEqual(['ts', 'rs']);
        expect(rowAt(ctx, 1).tags).toEqual(['go']);
        await openAt(ctx, 1, 1);
        ctx.snapshot('英語の案内');
      },
    });
  });

  // 追加(1.11.0 の実アプリの点検 ED6-02 / ED3-09): 固定行のチップと、名前の順の並べ替え。
  it('固定行のセルもチップ・並べ替えは候補の順に並べた名前で比べる', async () => {
    await expectParity({
      features: ['multiSelect', 'pinnedRows'],
      props: props({ pinnedTopRows: [{ id: 99, skills: ['go', 'ts'], tags: null }] }),
      steps: async (ctx) => {
        ctx.snapshot('固定行のチップ');
        await ctx.act(() => {
          call(ctx, 'applyState', { sort: [{ columnKey: 'skills', direction: 'asc' }] });
        });
        const ids = Array.from(
          ctx.container.querySelectorAll<HTMLElement>('.ssg-body-row[data-row-index] .ssg-body-cell[data-ssg-col-key="id"]'),
          (element) => element.textContent,
        );
        // 名前: 1 = 「TypeScript、Rust」、3 = 「zz」(候補に無い値)、2 = 空(末尾)。
        expect(Array.from(new Set(ids))).toEqual(['1', '3', '2']);
        ctx.snapshot('名前の順');
      },
    });
  });

  it('機能が無いとき: セルは文字、文字の入力欄で区切りの文字を書ける', async () => {
    await expectParity({
      features: [],
      allowMissingFeatures: true,
      props: props(),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        ctx.snapshot('機能が無いときのセル');
        await openAt(ctx, 1, 1);
        ctx.snapshot('文字の入力欄');
        await typeInto(ctx, 'Go、Rust');
        await press(ctx, 'Enter');
        logRows(ctx, '文字の入力欄で確定');
        expect(rowAt(ctx, 1).skills).toEqual(['go', 'rs']);
        if (document.querySelector('.ssg-select-editor-popover--multi')) {
          throw new Error(`[${ctx.framework}] 機能が無いのにポップアップがあります`);
        }
      },
    });
  });
});