// 追加(1.16.0 / セルの結合): React 版と Solid 版の spanRows / colSpan を同じ操作で動かして、DOM と通知が同じかを見ます。
//   結合したセルの描き方(縦・横・隠れたセル・中身の器・aria-rowspan / aria-colspan)・隠れたセルを押すと左上・キーで結合を出る・
//   編集の確定とチェックボックスと Delete と貼り付けが結合のすべての行へ・並べ替えの後の結び直し・エクスポートの cellSpans・
//   機能なしの構成。
import { afterAll, beforeAll, describe, it } from 'vitest';
import { fireEvent } from '@solidjs/testing-library';
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid-core/testing';
import { expectParity, type ParityContext } from './harness';

type Row = { id: number; dept: string; team: string; name: string; note: string; done: boolean };

let clipboardText = '';
beforeAll(() => {
  installJsdomLayoutStubs({ width: 900, height: 400 });
  // 追加(1.16.0 の実アプリの点検): 1 つの結合のコピーと貼り付け(CS3-01)。
  Object.defineProperty(navigator, 'clipboard', {
    value: {
      writeText: (text: string) => {
        clipboardText = text;
        return Promise.resolve();
      },
    },
    configurable: true,
  });
});
afterAll(() => {
  Reflect.deleteProperty(navigator, 'clipboard');
});

const makeRows = (): Row[] => [
  { id: 1, dept: '営業', team: '東', name: '佐藤', note: 'a', done: true },
  { id: 2, dept: '営業', team: '東', name: '鈴木', note: 'b', done: true },
  { id: 3, dept: '営業', team: '西', name: '高橋', note: 'c', done: false },
  { id: 4, dept: '開発', team: '西', name: '小計', note: '', done: false },
  { id: 5, dept: '開発', team: '北', name: '伊藤', note: 'e', done: false },
  { id: 6, dept: '', team: '', name: '渡辺', note: 'f', done: true },
  { id: 7, dept: '', team: '', name: '山本', note: 'g', done: true },
];

const columns = [
  { key: 'dept', title: '部署', width: 100, spanRows: true },
  {
    key: 'team',
    title: 'チーム',
    width: 100,
    spanRows: ({ rowA, rowB }: { rowA: Row; rowB: Row }) => rowA.dept === rowB.dept && rowA.team === rowB.team,
  },
  { key: 'name', title: '名前', width: 120, colSpan: ({ row }: { row: Row }) => (row.name === '小計' ? 2 : 1) },
  { key: 'note', title: 'メモ', width: 120 },
  { key: 'done', title: '済', width: 60, editor: { type: 'checkbox' }, spanRows: true },
];

const call = (ctx: ParityContext, name: string, ...args: unknown[]) =>
  (ctx.handle()[name] as unknown as (...a: unknown[]) => unknown)(...args);

const cellOf = (ctx: ParityContext, rowKey: number, columnKey: string): HTMLElement => {
  const element = ctx.container.querySelector<HTMLElement>(
    `.ssg-body-row[data-row-key="${rowKey}"] [data-ssg-col-key="${columnKey}"]`,
  );
  if (!element) {
    throw new Error(`[${ctx.framework}] 行 ${rowKey} の ${columnKey} のセルがありません`);
  }
  return element;
};

const logState = (ctx: ParityContext, label: string) => {
  ctx.log(label, { active: call(ctx, 'getActiveCell'), selection: call(ctx, 'getSelection') });
};

describe('React 版と同じセルの結合', () => {
  it('描き方・押す・キー・書き込み・並べ替え・エクスポート', async () => {
    await expectParity({
      features: ['cellSpan', 'export'],
      controlledRows: true,
      watch: ['onRowsChange', 'onActiveCellChange'],
      callOrder: 'byName',
      props: () => ({
        rows: makeRows(),
        columns,
        rowKeyGetter: (row: Row) => row.id,
        rowHeight: 30,
        height: 360,
      }),
      steps: async (ctx) => {
        ctx.snapshot('はじめ');
        if (!ctx.container.querySelector('.ssg-body-cell--spanned')) {
          throw new Error(`[${ctx.framework}] 結合したセルがありません`);
        }
        await ctx.act(() => {
          fireEvent.pointerDown(cellOf(ctx, 3, 'note'), { button: 0, pointerId: 1 });
          fireEvent.pointerUp(cellOf(ctx, 3, 'note'), { button: 0, pointerId: 1 });
        });
        logState(ctx, 'メモの 3 行目');
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'ArrowLeft' });
        });
        logState(ctx, '← でチーム(縦の結合の 3 行目 = 左上へ寄せない・入ったセルを覚える)');
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'ArrowLeft' });
        });
        logState(ctx, '← で部署(営業の結合)');
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'ArrowDown' });
        });
        logState(ctx, '↓ で結合の下へ');
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'ArrowUp' });
        });
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'ArrowRight', shiftKey: true });
        });
        logState(ctx, 'Shift+→ で範囲が結合を含む');
        ctx.snapshot('範囲の選択');
        // 編集の確定は結合のすべての行へ
        await ctx.act(() => {
          call(ctx, 'selectCell', 0, 0);
        });
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'F2' });
        });
        ctx.snapshot('結合の編集');
        await ctx.act(() => {
          const input = ctx.container.querySelector<HTMLInputElement>('.ssg-cell-editor-input');
          if (!input) {
            throw new Error(`[${ctx.framework}] エディタがありません`);
          }
          fireEvent.input(input, { target: { value: '営業部' } });
          fireEvent.keyDown(input, { key: 'Enter' });
        });
        await ctx.act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
        ctx.snapshot('確定の後');
        logState(ctx, 'Enter の後は結合の下');
        // チェックボックスの Space
        await ctx.act(() => {
          call(ctx, 'selectCell', 1, 4);
        });
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: ' ' });
        });
        ctx.snapshot('チェックボックス');
        // Delete は結合のすべての行を空に
        await ctx.act(() => {
          call(ctx, 'selectCell', 3, 1);
        });
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'Delete' });
        });
        ctx.snapshot('Delete');
        // 並べ替えの後の結び直し
        await ctx.act(() => {
          call(ctx, 'applyState', { sort: [{ key: 'name', direction: 'asc' }] });
        });
        ctx.snapshot('並べ替えの後');
        ctx.log('エクスポート', call(ctx, 'getExportData', { includeCellSpans: true }));
      },
    });
  });

  it('別視点のレビューの修正(隠れたセルへの貼り付け・canEditCell・Shift+矢印の起点・PageDown・窓より上の結合)', async () => {
    const many = (): Row[] =>
      Array.from({ length: 200 }, (_, index) => ({
        id: index + 1,
        dept: index < 150 ? '営業' : '開発',
        team: index < 100 ? '東' : `t${index}`,
        name: `n${index}`,
        note: `m${index}`,
        done: false,
      }));
    await expectParity({
      features: ['cellSpan'],
      controlledRows: true,
      watch: ['onRowsChange', 'onPasteSkipped'],
      callOrder: 'byName',
      props: () => ({
        rows: many(),
        columns: columns.map((column) => (column.key === 'team' ? { ...column, spanRows: true } : column)),
        rowKeyGetter: (row: Row) => row.id,
        rowHeight: 30,
        height: 360,
        canEditCell: (_rowIndex: number, _colIndex: number, row: Row, column: { key: string }) =>
          !(row.id === 2 && column.key === 'dept'),
      }),
      steps: async (ctx) => {
        // 隠れたセルへ違う文字を貼ると書かなかったセルとして知らせ、canEditCell が false の行へは写さない。
        await ctx.act(() => {
          call(ctx, 'selectCell', 0, 0);
        });
        await ctx.act(() => {
          fireEvent.paste(ctx.shell(), { clipboardData: { getData: () => '総務\n人事\n総務' } });
        });
        ctx.log('貼り付けの後の部署', (ctx.rows() as Row[]).slice(0, 4).map((row) => row.dept));
        // Shift+矢印で広げて縮めると、広げる前の起点へ戻る。
        await ctx.act(() => {
          call(ctx, 'selectCell', 3, 3);
        });
        for (const key of ['ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowRight']) {
          await ctx.act(() => {
            fireEvent.keyDown(ctx.shell(), { key, shiftKey: true });
          });
          logState(ctx, `Shift+${key}`);
        }
        // 1 画面より高い結合から PageDown で外へ。
        await ctx.act(() => {
          call(ctx, 'selectCell', 20, 0);
        });
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'PageDown' });
        });
        logState(ctx, 'PageDown');
        // 窓より上に左上がある結合(済 0〜199 行・チーム 0〜99 行・部署 2〜149 行)。同じ左上の行(1 行目)の写しに
        //   描く列が {チーム, 済} → {済} と変わる。
        const scroller = ctx.container.querySelector<HTMLElement>('.ssg-scroll-container');
        if (!scroller) {
          throw new Error('スクロールの器がありません');
        }
        const ghostSummary = () =>
          Array.from(ctx.container.querySelectorAll<HTMLElement>('.ssg-body-row'))
            .filter((row) => row.querySelector('[data-ssg-row-span]') !== null)
            .map(
              (row) =>
                `${row.getAttribute('data-row-key')}:${Array.from(row.querySelectorAll('[data-ssg-row-span]'))
                  .map((cell) => cell.getAttribute('data-ssg-col-key'))
                  .join('+')}`,
            );
        await ctx.act(() => {
          scroller.scrollTop = 2400;
          scroller.dispatchEvent(new Event('scroll'));
        }, 120);
        ctx.log('80 行目あたりの結合', ghostSummary());
        ctx.snapshot('80 行目あたり(チームと済と部署の結合が窓より上)');
        await ctx.act(() => {
          scroller.scrollTop = 4200;
          scroller.dispatchEvent(new Event('scroll'));
        }, 120);
        ctx.log('140 行目あたりの結合', ghostSummary());
        ctx.snapshot('140 行目あたり(済と部署の結合が窓より上・チームの結合は終わった)');
      },
    });
  });

  it('実アプリの点検の修正(1 つの結合のコピー・結合が伸びたときの寄せ直し・Shift+クリック・Home / End・すべて置換)', async () => {
    await expectParity({
      features: ['cellSpan', 'export', 'find', 'findReplace'],
      controlledRows: true,
      watch: ['onRowsChange', 'onActiveCellChange'],
      callOrder: 'byName',
      props: () => ({
        rows: makeRows(),
        columns,
        rowKeyGetter: (row: Row) => row.id,
        rowHeight: 30,
        height: 360,
        find: { replace: true },
      }),
      steps: async (ctx) => {
        const pressCell = async (rowKey: number, columnKey: string, shiftKey = false) => {
          await ctx.act(() => {
            fireEvent.pointerDown(cellOf(ctx, rowKey, columnKey), { button: 0, pointerId: 1, shiftKey });
            fireEvent.pointerUp(cellOf(ctx, rowKey, columnKey), { button: 0, pointerId: 1, shiftKey });
          });
        };
        // 1 つの結合(部署の営業 0〜2 行目)のコピーを済の結合(0〜1 行目)へ貼ると、その結合だけを埋める(CS3-01)。
        await ctx.act(() => {
          call(ctx, 'selectCell', 0, 0);
        });
        clipboardText = '';
        await ctx.act(async () => {
          fireEvent.keyDown(ctx.shell(), { key: 'c', ctrlKey: true });
          await Promise.resolve();
          await Promise.resolve();
        });
        ctx.log('1 つの結合のコピー', clipboardText);
        await ctx.act(() => {
          call(ctx, 'selectCell', 0, 3);
        });
        await ctx.act(() => {
          fireEvent.paste(ctx.shell(), { clipboardData: { getData: () => clipboardText } });
        });
        ctx.log('メモへ貼った', (ctx.rows() as Row[]).map((row) => row.note));
        // 値が変わって結合が伸び、アクティブセルが隠れたら左上へ寄せる(CS6-01)。
        await ctx.act(() => {
          call(ctx, 'selectCell', 3, 0);
        });
        await ctx.act(() => {
          call(ctx, 'applyRows', (prev: Row[]) => prev.map((row) => (row.id === 4 ? { ...row, dept: '営業' } : row)));
        });
        logState(ctx, '結合が伸びた後');
        // Shift+クリックで結合を含んで広がった範囲から、もう一度 Shift+クリック(CS2-01)。
        await pressCell(5, 'note');
        await pressCell(1, 'dept', true);
        logState(ctx, 'Shift+クリックで部署の結合まで');
        await pressCell(7, 'note', true);
        logState(ctx, 'もう一度 Shift+クリック');
        // 結合に入ったセルからの Home / End(CS1-04)。
        await ctx.act(() => {
          call(ctx, 'selectCell', 2, 2);
        });
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'ArrowLeft' });
        });
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'End' });
        });
        logState(ctx, '結合に入って End');
        // すべて置換は結合を 1 つと数える(CS1-05)。
        await ctx.act(() => {
          call(ctx, 'openFind', { query: '営業', replace: true });
        }, 120);
        let replaced: unknown;
        await ctx.act(async () => {
          replaced = await (call(ctx, 'replaceAll', '営業部') as Promise<unknown>);
        }, 120);
        ctx.log('すべて置換', replaced);
        ctx.log('置換の後の部署', (ctx.rows() as Row[]).map((row) => row.dept));
      },
    });
  });

  it('開いた展開行をまたぐ結合は、画面では切りエクスポートでは結ぶ(CS3-05)', async () => {
    await expectParity({
      features: ['cellSpan', 'export'],
      props: () => ({
        rows: makeRows(),
        columns,
        rowKeyGetter: (row: Row) => row.id,
        rowHeight: 30,
        height: 360,
        detailRow: { render: () => '詳細', height: 40 },
      }),
      steps: async (ctx) => {
        await ctx.act(() => {
          call(ctx, 'setDetailRowExpanded', 1, true);
        });
        ctx.snapshot('1 行目の展開行を開いた');
        ctx.log('エクスポートの結合', (call(ctx, 'getExportData', { includeCellSpans: true }) as { cellSpans: unknown }).cellSpans);
      },
    });
  });

  // 追加(1.16.0 のユーザーの確認): 結合のセルもふつうのセルと同じく見た目を変えられる(ctx は左上のセル)。
  it('cellClassName(関数と style)・getRowClassName・renderCell・cellNote・カラースケールが結合のセルにも効く', async () => {
    await expectParity({
      features: ['cellSpan', 'conditionalFormat'],
      props: (framework) => ({
        rows: makeRows(),
        columns: [
          ...columns.map((column) =>
            column.key === 'dept'
              ? {
                  ...column,
                  cellClassName: (ctx: { row: Row }) => ({
                    className: `my-dept-${ctx.row.id}`,
                    style: framework === 'react' ? { backgroundColor: 'rgb(1, 2, 3)' } : { 'background-color': 'rgb(1, 2, 3)' },
                  }),
                  cellNote: (ctx: { row: Row }) => `メモ ${ctx.row.id}`,
                  renderCell: (ctx: { value: unknown; row: Row }) => `${String(ctx.value)}-${ctx.row.id}`,
                }
              : column.key === 'name'
                ? { ...column, cellClassName: (ctx: { row: Row }) => `my-name-${ctx.row.id}` }
                : column,
          ),
          { key: 'id', title: '番号', width: 60, spanRows: () => true, conditionalFormat: { colorScale: {} } },
        ],
        rowKeyGetter: (row: Row) => row.id,
        rowHeight: 30,
        height: 360,
        getRowClassName: (row: Row) => (row.id === 1 ? 'my-row-1' : undefined),
      }),
      steps: async (ctx) => {
        ctx.snapshot('見た目のカスタム');
        const dept = cellOf(ctx, 1, 'dept');
        if (!dept.classList.contains('my-dept-1') || !dept.classList.contains('my-row-1') || dept.style.backgroundColor !== 'rgb(1, 2, 3)') {
          throw new Error(`[${ctx.framework}] 結合のセルにセルの書式が付いていません: ${dept.className}`);
        }
        if (!cellOf(ctx, 4, 'name').classList.contains('my-name-4')) {
          throw new Error(`[${ctx.framework}] 横の結合のセルにセルの書式が付いていません`);
        }
      },
    });
  });

  it('機能なしの構成は結合せずに描く', async () => {
    await expectParity({
      allowMissingFeatures: true,
      props: () => ({
        rows: makeRows(),
        columns,
        rowKeyGetter: (row: Row) => row.id,
        rowHeight: 30,
        height: 360,
      }),
      steps: async (ctx) => {
        ctx.snapshot('機能なし');
        if (ctx.container.querySelector('.ssg-body-cell--spanned')) {
          throw new Error(`[${ctx.framework}] 機能なしなのに結合しています`);
        }
      },
    });
  });
});
