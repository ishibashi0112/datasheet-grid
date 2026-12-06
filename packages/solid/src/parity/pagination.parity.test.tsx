// 追加(1.15.0 / ページ送りと読み込み中): React 版と Solid 版の pagination と loading を同じ操作で動かして、DOM と通知が同じかを
//   見ます。下部バーの右のページ送り(行の範囲・番号のボタン・表示件数)・ページを替える 3 つの入口(ボタン・表示件数・ハンドル)・
//   onPageChange・通し番号の行番号と aria-rowindex・ほかのページのセルを選ぶ・ページの端で止まるキー・下部バーを出さない表の帯・
//   renderBottomBar の ctx.pagination・機能なしの構成・行の無い読み込み中の骨組み・行のある読み込み中の面と線。
import { beforeAll, describe, it } from 'vitest';
import { fireEvent } from '@solidjs/testing-library';
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid-core/testing';
import { expectParity, type ParityContext } from './harness';

type Row = { id: number; name: string; qty: number };

beforeAll(() => {
  installJsdomLayoutStubs({ width: 900, height: 400 });
});

const makeRows = (count: number): Row[] =>
  Array.from({ length: count }, (_, i) => ({ id: i + 1, name: `品目 ${i + 1}`, qty: (i * 7) % 50 }));

const columns = [
  { key: 'id', title: 'ID', width: 60 },
  { key: 'name', title: '品名', width: 140 },
  { key: 'qty', title: '数量', width: 100, align: 'right', editor: { type: 'number' } },
];

const call = (ctx: ParityContext, name: string, ...args: unknown[]) =>
  (ctx.handle()[name] as unknown as (...a: unknown[]) => unknown)(...args);

const pagerButton = (ctx: ParityContext, selector: string): HTMLElement => {
  const element = ctx.container.querySelector<HTMLElement>(selector);
  if (!element) {
    throw new Error(`[${ctx.framework}] ${selector} がありません`);
  }
  return element;
};

const logPage = (ctx: ParityContext, label: string) => {
  ctx.log(label, {
    page: call(ctx, 'getPageInfo'),
    active: call(ctx, 'getActiveCell'),
    selection: call(ctx, 'getSelection'),
  });
};

describe('React 版と同じページ送り', () => {
  it('下部バーのページ送り・ボタン・表示件数・ハンドル・onPageChange', async () => {
    await expectParity({
      features: ['pagination', 'export'],
      watch: ['onPageChange', 'onActiveCellChange'],
      // onPageChange と onActiveCellChange はどちらも描いた後の通知で、2 つの間の順番は React 版と違う(docs/solid/README.md の
      //   「残した違い(通知の順番)」)。それぞれの中身・回数・順番は比べる。
      callOrder: 'byName',
      props: () => ({
        rows: makeRows(95),
        columns,
        rowKeyGetter: (row: Row) => row.id,
        rowHeight: 30,
        height: 360,
        pagination: { pageSize: 20 },
      }),
      steps: async (ctx) => {
        ctx.snapshot('はじめ(1 ページ目)');
        // 両方とも描かずに同じ、を見逃さない。
        if (!ctx.container.querySelector('nav.ssg-pager')) {
          throw new Error(`[${ctx.framework}] ページ送りがありません`);
        }
        logPage(ctx, 'はじめ');
        ctx.track('次へのボタン', () => ctx.container.querySelector('.ssg-pager-button--next'));
        await ctx.act(() => {
          fireEvent.click(pagerButton(ctx, '.ssg-pager-button--next'));
        });
        ctx.snapshot('次へ(2 ページ目)');
        logPage(ctx, '次へ');
        await ctx.act(() => {
          const button = Array.from(ctx.container.querySelectorAll('.ssg-pager-button--page')).find(
            (element) => element.textContent === '5',
          );
          if (!button) {
            throw new Error(`[${ctx.framework}] 5 ページ目のボタンがありません`);
          }
          fireEvent.click(button);
        });
        ctx.snapshot('5 ページ目の番号');
        await ctx.act(() => {
          const select = pagerButton(ctx, '.ssg-pager-size-select') as HTMLSelectElement;
          select.value = '50';
          fireEvent.change(select);
        });
        ctx.snapshot('表示件数 50(先頭の行が入るページ)');
        logPage(ctx, '表示件数 50');
        await ctx.act(() => {
          call(ctx, 'setPageSize', 20);
        });
        await ctx.act(() => {
          call(ctx, 'setPage', 0);
        });
        ctx.snapshot('ハンドルで 1 ページ目');
        await ctx.act(() => {
          call(ctx, 'selectCell', 63, 1);
        });
        ctx.snapshot('ほかのページのセルを選ぶ(4 ページ目へ)');
        logPage(ctx, 'selectCell(63, 1)');
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'End', ctrlKey: true });
        });
        logPage(ctx, 'Ctrl+End はページの最後の行');
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'a', ctrlKey: true });
        });
        logPage(ctx, 'Ctrl+A はページの中だけ');
        await ctx.act(() => {
          call(ctx, 'setPage', 99);
        });
        ctx.snapshot('範囲の外は最後のページ');
        logPage(ctx, 'setPage(99)');
        ctx.log('エクスポート page', (call(ctx, 'getExportData', { scope: 'page' }) as { rows: unknown[] }).rows.length);
        ctx.log('エクスポート view', (call(ctx, 'getExportData', { scope: 'view' }) as { rows: unknown[] }).rows.length);
      },
    });
  });

  it('絞り込みで 1 ページ目・行が減ったら寄せる・状態の保存と戻し', async () => {
    await expectParity({
      features: ['pagination', 'filtering'],
      watch: ['onPageChange'],
      props: () => ({
        rows: makeRows(60),
        columns,
        rowKeyGetter: (row: Row) => row.id,
        rowHeight: 30,
        height: 360,
        pagination: { pageSize: 20, pageSizeOptions: false },
      }),
      steps: async (ctx) => {
        await ctx.act(() => {
          call(ctx, 'setPage', 2);
        });
        ctx.snapshot('3 ページ目(表示件数なし)');
        ctx.log('getState', call(ctx, 'getState'));
        await ctx.act(() => {
          call(ctx, 'applyState', { filters: { globalText: '品目 1' } });
        });
        ctx.snapshot('絞り込みで 1 ページ目');
        await ctx.act(() => {
          call(ctx, 'applyState', { filters: { globalText: '' }, page: 2 });
        });
        await ctx.setProps({ rows: makeRows(30) });
        ctx.snapshot('行が減って最後のページへ寄せた');
        logPage(ctx, '行が減った');
      },
    });
  });

  it('下部バーを出さない表の帯・件数なし・renderBottomBar の ctx.pagination・機能なし', async () => {
    const { createElement } = await import('react');
    type BarContext = { pagination?: { page: number; pageCount: number } | null; loading?: boolean };
    const describeBar = (ctx: BarContext) =>
      `page=${ctx.pagination ? `${ctx.pagination.page + 1}/${ctx.pagination.pageCount}` : 'null'} loading=${String(ctx.loading)}`;
    const reactBar = (ctx: BarContext) => createElement('div', { className: 'my-bottom' }, describeBar(ctx));
    const solidBar = (ctx: BarContext) => <div class="my-bottom">{describeBar(ctx)}</div>;
    await expectParity({
      features: ['pagination'],
      props: () => ({
        rows: makeRows(45),
        columns,
        rowKeyGetter: (row: Row) => row.id,
        rowHeight: 30,
        height: 360,
        pagination: true,
        showBottomBar: false,
      }),
      steps: async (ctx) => {
        ctx.snapshot('下部バーなし = 帯');
        await ctx.setProps({ showBottomBar: true, showBottomBarCounts: false, pagination: { pageSize: 20 } });
        ctx.snapshot('件数なしのバー');
        await ctx.setProps({ renderBottomBar: ctx.framework === 'react' ? reactBar : solidBar });
        await ctx.act(() => {
          call(ctx, 'setPage', 1);
        });
        ctx.snapshot('renderBottomBar(部品は描かず ctx.pagination)');
      },
    });
  });

  it('機能なしの構成では区切らない(開発時に警告)', async () => {
    await expectParity({
      allowMissingFeatures: ['pagination'],
      props: () => ({
        rows: makeRows(45),
        columns,
        rowKeyGetter: (row: Row) => row.id,
        rowHeight: 30,
        height: 360,
        pagination: { pageSize: 20 },
      }),
      steps: async (ctx) => {
        ctx.snapshot('機能なし');
        ctx.log('getPageInfo', call(ctx, 'getPageInfo'));
      },
    });
  });
});

describe('React 版と同じページ送り(1.15.0 のレビューの指摘)', () => {
  it('入力行で行にしたら新しい最後のページの入力行へ・途中のページの下端からの貼り付け・onStateChange のページ・表示件数の選択', async () => {
    await expectParity({
      features: ['pagination', 'newRow'],
      watch: ['onPageChange', 'onStateChange'],
      callOrder: 'byName',
      props: () => {
        let nextId = 100;
        return {
          rows: makeRows(40),
          columns,
          rowKeyGetter: (row: Row) => row.id,
          createRow: () => ({ id: (nextId += 1), name: '', qty: 0 }),
          newRow: true,
          rowHeight: 30,
          height: 360,
          pagination: { pageSize: 20 },
          onStateChange: () => {},
        };
      },
      steps: async (ctx) => {
        await ctx.act(() => {
          call(ctx, 'setPage', 1);
        });
        await ctx.act(() => {
          call(ctx, 'focusNewRow');
        });
        logPage(ctx, '入力行へ');
        await ctx.act(() => {
          call(ctx, 'selectCell', 40, 1);
        });
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'F2' });
        });
        await ctx.act(() => {
          const input = ctx.container.querySelector<HTMLInputElement>('.ssg-cell-editor-input');
          if (!input) {
            throw new Error(`[${ctx.framework}] エディタがありません`);
          }
          fireEvent.input(input, { target: { value: '新しい行' } });
        });
        await ctx.act(() => {
          const input = ctx.container.querySelector<HTMLInputElement>('.ssg-cell-editor-input');
          fireEvent.keyDown(input ?? ctx.shell(), { key: 'Enter' });
        });
        ctx.log('行の数', ctx.rows().length);
        logPage(ctx, 'Enter で行にした(3 ページ目の入力行へ)');
        ctx.snapshot('行にした後の最後のページ');
        await ctx.act(() => {
          call(ctx, 'setPage', 0);
        });
        await ctx.act(() => {
          call(ctx, 'selectCell', 19, 1);
        });
        await ctx.act(() => {
          fireEvent.paste(ctx.shell(), { clipboardData: { getData: () => 'A\nB\nC' } });
        });
        ctx.log(
          '途中のページの下端から貼った後',
          ctx.rows().slice(18, 22).map((row) => (row as Row).name),
        );
        ctx.log('行の数(足さない)', ctx.rows().length);
        await ctx.act(() => {
          call(ctx, 'setPageSize', 50);
        });
        const select = ctx.container.querySelector<HTMLSelectElement>('.ssg-pager-size-select');
        ctx.log('表示件数の選択', select?.value);
      },
    });
  });
});

describe('React 版と同じ読み込み中の表示', () => {
  it('行が無い間の骨組み・行が届く・行があるときの面と線・止まる編集', async () => {
    await expectParity({
      props: () => ({
        rows: [] as Row[],
        columns,
        rowKeyGetter: (row: Row) => row.id,
        rowHeight: 30,
        height: 360,
        loading: true,
      }),
      steps: async (ctx) => {
        ctx.snapshot('行が無い読み込み中(骨組み)');
        if (ctx.container.querySelectorAll('.ssg-body-row--placeholder').length === 0) {
          throw new Error(`[${ctx.framework}] 骨組みの行がありません`);
        }
        await ctx.setProps({ rows: makeRows(5), loading: false });
        ctx.snapshot('行が届いた');
        await ctx.act(() => {
          call(ctx, 'selectCell', 1, 1);
        });
        await ctx.setProps({ loading: true });
        ctx.snapshot('行のある読み込み中(面と線)');
        ctx.log('startEditing は止まる', call(ctx, 'startEditing'));
        await ctx.setProps({ loading: false });
        ctx.log('読み込み中でなければ編集できる', call(ctx, 'startEditing'));
        ctx.snapshot('読み込み中でない');
      },
    });
  });

  it('ページ送りと一緒に(件数の所に「読み込み中」)', async () => {
    await expectParity({
      features: ['pagination'],
      props: () => ({
        rows: [] as Row[],
        columns,
        rowKeyGetter: (row: Row) => row.id,
        rowHeight: 30,
        height: 360,
        loading: true,
        pagination: { pageSize: 20 },
      }),
      steps: async (ctx) => {
        ctx.snapshot('行が無い読み込み中のページ送り');
        await ctx.setProps({ rows: makeRows(50), loading: false });
        ctx.snapshot('行が届いたページ送り');
      },
    });
  });
});

describe('React 版と同じページ送りと読み込み中(1.15.0 の実アプリの点検)', () => {
  it('読み込みが始まったときに開いていたエディタは確定すると書く・読み込み前の initialState のページ・グループ行の番号', async () => {
    await expectParity({
      features: ['pagination', 'grouping'],
      watch: ['onPageChange', 'onStateChange'],
      callOrder: 'byName',
      props: () => ({
        rows: [] as Row[],
        columns: [{ key: 'group', title: '組', width: 80, rowGroup: true }, ...columns],
        rowKeyGetter: (row: Row) => row.id,
        rowHeight: 30,
        height: 360,
        loading: true,
        pagination: { pageSize: 10 },
        initialState: { page: 2 },
      }),
      steps: async (ctx) => {
        logPage(ctx, '行が無い読み込み中');
        ctx.log('行が無い読み込み中の getState().page', (call(ctx, 'getState') as { page?: number }).page);
        await ctx.setProps({
          rows: makeRows(30).map((row) => ({ ...row, group: `g${Math.ceil(row.id / 3)}` })),
          loading: false,
        });
        ctx.snapshot('行が届いて initialState のページ(グループ行の番号は通し番号)');
        logPage(ctx, '行が届いた');
        await ctx.act(() => {
          call(ctx, 'startEditing', 21, 2);
        });
        await ctx.setProps({ loading: true });
        const editor = ctx.container.querySelector<HTMLInputElement>('.ssg-cell-editor-input');
        if (!editor) {
          throw new Error(`[${ctx.framework}] 読み込みが始まってエディタが閉じました`);
        }
        await ctx.act(() => {
          fireEvent.input(editor, { target: { value: '直した' } });
          fireEvent.change(editor, { target: { value: '直した' } });
          fireEvent.keyDown(editor, { key: 'Enter' });
        });
        ctx.snapshot('読み込み中に確定した');
        const committed = ctx.rows().find((row) => (row as Row).name === '直した');
        if (!committed) {
          throw new Error(`[${ctx.framework}] 読み込み中に確定した値が書かれていません`);
        }
        ctx.log('確定した行', committed);
        ctx.log('読み込み中は新しい編集を始めない', call(ctx, 'startEditing', 22, 2));
      },
    });
  });
});
