// 追加(1.10.0 / 入力行): React 版と Solid 版の newRow を同じ操作で動かして、DOM と通知が同じかを見ます。空の入力行の見た目
//   (＊ の行番号・空の入力行の文字)、打って Enter で行にする、Tab で下書き(✎)にしてアクティブセルが出たら行にする、Escape で
//   下書きを捨てる、入力行からの貼り付け、範囲の選択と全選択が入力行を含まないこと、focusNewRow()、元に戻すの 1 回。
import { beforeAll, describe, it } from 'vitest';
import { fireEvent } from '@solidjs/testing-library';
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid-core/testing';
import { expectParity, type ParityContext } from './harness';

type Row = { id: number; name: string; qty: number | null; note: string };

const makeRows = (): Row[] => [
  { id: 1, name: 'alpha', qty: 1, note: '' },
  { id: 2, name: 'beta', qty: 2, note: '' },
];

const columns = [
  { key: 'id', title: 'ID', width: 60, readOnly: true },
  { key: 'name', title: '名前', width: 120 },
  { key: 'qty', title: '数量', width: 80, editor: { type: 'number' } },
  { key: 'note', title: 'メモ', width: 120 },
];

beforeAll(() => {
  installJsdomLayoutStubs({ width: 900, height: 400 });
});

const call = (ctx: ParityContext, name: string, ...args: unknown[]) =>
  (ctx.handle()[name] as unknown as (...a: unknown[]) => unknown)(...args);

const press = async (ctx: ParityContext, label: string, init: KeyboardEventInit & { key: string }, target?: Element) => {
  let notPrevented = true;
  await ctx.act(() => {
    notPrevented = fireEvent.keyDown(target ?? ctx.shell(), init);
  });
  ctx.log(label, { prevented: !notPrevented });
};
const editorInput = (ctx: ParityContext): HTMLInputElement => {
  const element = ctx.container.querySelector<HTMLInputElement>('.ssg-cell-editor-input');
  if (!element) {
    throw new Error(`[${ctx.framework}] エディタがありません`);
  }
  return element;
};
const typeInto = async (ctx: ParityContext, text: string) => {
  await ctx.act(() => {
    fireEvent.input(editorInput(ctx), { target: { value: text } });
  });
};
const logState = (ctx: ParityContext, label: string) => {
  ctx.log(label, {
    rows: ctx.rows().map((row) => {
      const r = row as Row;
      return [r.id, r.name, r.qty, r.note];
    }),
    active: call(ctx, 'getActiveCell'),
    selection: call(ctx, 'getSelection'),
  });
};

// createRow はフレームワークごとに同じ番号から数えます(両方で同じ id の行を作る)。
const props =
  (overrides: Record<string, unknown> = {}) =>
  () => {
    let nextId = 100;
    return {
      rows: makeRows(),
      columns,
      rowKeyGetter: (row: Row) => row.id,
      createRow: () => ({ id: (nextId += 1), name: '', qty: null, note: '' }),
      newRow: true,
      height: 300,
      ...overrides,
    };
  };

describe('React 版と同じ入力行(newRow)', () => {
  it('空の入力行の見た目・打って Enter で行にする・次の入力行へ', async () => {
    await expectParity({
      features: ['newRow'],
      props: props(),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        ctx.snapshot('空の入力行');
        await ctx.act(() => {
          ctx.log('focusNewRow', call(ctx, 'focusNewRow'));
        });
        logState(ctx, '入力行へ');
        await press(ctx, 'F2', { key: 'F2' });
        await typeInto(ctx, 'gamma');
        ctx.snapshot('入力行で編集中');
        await press(ctx, 'Enter', { key: 'Enter' }, editorInput(ctx));
        logState(ctx, 'Enter で行にした');
        ctx.snapshot('行にした後');
        await press(ctx, 'Ctrl+Z', { key: 'z', ctrlKey: true });
        logState(ctx, '元に戻した(1 回で消える)');
      },
    });
  });

  it('Tab で下書き(✎)・アクティブセルが出たら行にする・Escape で下書きを捨てる', async () => {
    await expectParity({
      features: ['newRow'],
      props: props({ getRowClassName: (row: Row) => (row.name === 'draft' ? 'is-draft' : undefined) }),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        await ctx.act(() => {
          call(ctx, 'focusNewRow');
        });
        await press(ctx, 'F2', { key: 'F2' });
        await typeInto(ctx, 'draft');
        await press(ctx, 'Tab', { key: 'Tab' }, editorInput(ctx));
        logState(ctx, 'Tab の後(まだ行ではない)');
        ctx.snapshot('下書き');
        await press(ctx, 'Escape', { key: 'Escape' });
        logState(ctx, 'Escape で捨てた');
        ctx.snapshot('捨てた後');
        await press(ctx, 'F2(もう一度)', { key: 'F2' });
        await typeInto(ctx, '7');
        await press(ctx, 'Tab(もう一度)', { key: 'Tab' }, editorInput(ctx));
        await ctx.act(() => {
          call(ctx, 'selectCell', 0, 1);
        });
        logState(ctx, 'アクティブセルが出たら行にする');
        ctx.snapshot('出た後');
      },
    });
  });

  it('newRow.onDraftChange は下書きの変化を描いた後に知らせる(1.10.0 の点検 E2-03)', async () => {
    // 2 つの版は順に動かすので、知らせは 1 つの配列に貯めて、版ごとに最初に空にして最後に記録します。
    const drafts: unknown[] = [];
    await expectParity({
      features: ['newRow'],
      props: props({ newRow: { onDraftChange: (draft: Row | null) => drafts.push(draft === null ? null : [draft.name, draft.qty]) } }),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        drafts.length = 0;
        await ctx.act(() => {
          call(ctx, 'focusNewRow');
        });
        await press(ctx, 'F2', { key: 'F2' });
        await typeInto(ctx, 'draft');
        await press(ctx, 'Tab', { key: 'Tab' }, editorInput(ctx));
        await ctx.act(() => new Promise((resolve) => setTimeout(resolve, 20)));
        ctx.log('下書きになった後の知らせ', [...drafts]);
        await press(ctx, 'Escape', { key: 'Escape' });
        await ctx.act(() => new Promise((resolve) => setTimeout(resolve, 20)));
        ctx.log('捨てた後の知らせ', [...drafts]);
        if (JSON.stringify(drafts) !== JSON.stringify([['draft', null], null])) {
          throw new Error(`[${ctx.framework}] 知らせが違います: ${JSON.stringify(drafts)}`);
        }
      },
    });
  });

  it('入力行からの貼り付けで行が増える・範囲の選択と全選択は入力行を含まない', async () => {
    await expectParity({
      features: ['newRow'],
      props: props(),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        await ctx.act(() => {
          call(ctx, 'selectRange', { start: { row: 0, col: 1 }, end: { row: 2, col: 2 } });
        });
        logState(ctx, '入力行まで広げた範囲');
        await press(ctx, 'Ctrl+A', { key: 'a', ctrlKey: true });
        logState(ctx, '全選択');
        ctx.snapshot('全選択');
        await ctx.act(() => {
          call(ctx, 'selectCell', 2, 1);
        });
        await ctx.act(() => {
          fireEvent.paste(ctx.shell(), { clipboardData: { getData: () => 'x\t5\ny\t6' } });
        });
        logState(ctx, '入力行から貼った');
        ctx.snapshot('貼った後');
      },
    });
  });

  // 追加(1.10.0 の別視点のレビュー RA-6 / RA-7 / RB-3): 下書きがある間の元に戻す・範囲の選択からの setActiveCell・readOnly。
  it('下書きの間の元に戻す / やり直す・範囲を選んだまま setActiveCell(入力行)・下書きのまま readOnly', async () => {
    await expectParity({
      features: ['newRow'],
      props: props(),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        await ctx.act(() => {
          call(ctx, 'selectRange', { start: { row: 0, col: 1 }, end: { row: 1, col: 2 } });
        });
        await ctx.act(() => {
          call(ctx, 'setActiveCell', { row: 2, col: 1 });
        });
        logState(ctx, '範囲から入力行へ');
        await press(ctx, 'F2', { key: 'F2' });
        await typeInto(ctx, 'draft');
        await press(ctx, 'Tab', { key: 'Tab' }, editorInput(ctx));
        await ctx.act(() => {
          call(ctx, 'undo');
        });
        logState(ctx, '下書きの間の元に戻す');
        ctx.snapshot('元に戻した後');
        await ctx.act(() => {
          call(ctx, 'redo');
        });
        logState(ctx, 'やり直す');
        await ctx.act(() => {
          call(ctx, 'focusNewRow');
        });
        await press(ctx, 'F2(もう一度)', { key: 'F2' });
        await typeInto(ctx, 'second');
        await press(ctx, 'Tab(もう一度)', { key: 'Tab' }, editorInput(ctx));
        await ctx.setProps({ readOnly: true });
        logState(ctx, '下書きのまま readOnly');
        ctx.snapshot('readOnly の後');
      },
    });
  });

  it('出す条件が足りなければ入力行を出さない(readOnly)', async () => {
    await expectParity({
      features: ['newRow'],
      props: props({ readOnly: true }),
      steps: async (ctx) => {
        ctx.snapshot('readOnly');
        await ctx.act(() => {
          ctx.log('focusNewRow', call(ctx, 'focusNewRow'));
        });
      },
    });
  });

  // 追加(1.10.0 / trackChanges={{ rows: true }}): 入力行で足した行・applyRows で消した行・取り消す・保存済みにする。
  it('trackChanges={{ rows: true }}: 足した行の印と件数・消した行・revertChanges・markChangesSaved', async () => {
    await expectParity({
      features: ['newRow', 'changeTracking'],
      props: props({ trackChanges: { rows: true } }),
      watch: ['onRowsChange', 'onChangesChange'],
      steps: async (ctx) => {
        await ctx.act(() => {
          call(ctx, 'focusNewRow');
        });
        await press(ctx, 'F2', { key: 'F2' });
        await typeInto(ctx, 'gamma');
        await press(ctx, 'Enter', { key: 'Enter' }, editorInput(ctx));
        ctx.snapshot('足した行');
        await ctx.act(() => {
          call(ctx, 'applyRows', (prev: Row[]) => prev.filter((row) => row.id !== 1));
        });
        ctx.log('getChanges', call(ctx, 'getChanges'));
        ctx.snapshot('足して消した');
        await ctx.act(() => {
          call(ctx, 'revertChanges');
        });
        logState(ctx, '取り消した');
        ctx.snapshot('取り消した');
        await press(ctx, 'Ctrl+Z', { key: 'z', ctrlKey: true });
        logState(ctx, '元に戻した');
        await ctx.act(() => {
          call(ctx, 'markChangesSaved', call(ctx, 'getChanges'));
        });
        ctx.log('保存済みにした', call(ctx, 'getChanges'));
        ctx.snapshot('保存済み');
      },
    });
  });
});