// 追加(1.9.0 / ツリーデータ): React 版と Solid 版の treeData を同じ操作で動かして、DOM と通知が同じかを見ます。木の列の字下げと
//   開閉の印・行の読み上げ(treegrid / aria-level ほか)・印とキーとハンドルの開閉・onTreeRowOpenChange / onStateChange・
//   子を持つ行の集計のセル(読み取り専用・renderCell の ctx)・絞り込み(当たっていない親は薄く)・並べ替え・検索の移動で
//   親を開く・エディタの字下げ・合計行・エクスポート。
import { beforeAll, describe, expect, it } from 'vitest';
import { fireEvent } from '@solidjs/testing-library';
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid-core/testing';
import { expectParity, type ParityContext } from './harness';

type Dept = { id: string; parentId: string | null; name: string; budget: number };

beforeAll(() => {
  installJsdomLayoutStubs({ width: 900, height: 400 });
});

// 本社 ─ 営業部 ─ 第一課 / 第二課、本社 ─ 開発部 ─ 基盤課、監査室(子なし)。
const makeRows = (): Dept[] => [
  { id: 'a', parentId: null, name: '本社', budget: 0 },
  { id: 'b', parentId: 'a', name: '営業部', budget: 0 },
  { id: 'b1', parentId: 'b', name: '第一課', budget: 100 },
  { id: 'b2', parentId: 'b', name: '第二課', budget: 200 },
  { id: 'c', parentId: 'a', name: '開発部', budget: 0 },
  { id: 'c1', parentId: 'c', name: '基盤課', budget: 300 },
  { id: 'd', parentId: null, name: '監査室', budget: 50 },
];
const columns = [
  { key: 'name', title: '部署', width: 200, editable: true },
  { key: 'budget', title: '予算', width: 120, editable: true, editor: { type: 'number' }, aggFunc: 'sum' },
  { key: 'note', title: 'メモ', width: 120, editable: true },
];
const treeData = { getParentKey: (row: Dept) => row.parentId, column: 'name' };

const pointer = { button: 0, pointerId: 1, isPrimary: true, pointerType: 'mouse' };
const call = (ctx: ParityContext, name: string, ...args: unknown[]) =>
  (ctx.handle()[name] as unknown as (...a: unknown[]) => unknown)(...args);
const click = async (ctx: ParityContext, row: number, key: string) => {
  await ctx.act(() => {
    const target = ctx.cell(row, key, 'center');
    fireEvent.pointerDown(target, pointer);
    fireEvent.pointerUp(window, pointer);
    fireEvent.click(target, pointer);
  });
};
const pressInShell = async (ctx: ParityContext, key: string, init: Record<string, unknown> = {}) => {
  await ctx.act(() => {
    fireEvent.keyDown(ctx.shell(), { key, ...init });
  });
};
const toggle = (ctx: ParityContext, row: number): HTMLElement => {
  const element = ctx.cell(row, 'name', 'center').querySelector<HTMLElement>('.ssg-tree-toggle');
  if (!element) {
    throw new Error(`[${ctx.framework}] ${row} 行目に開閉の印がありません`);
  }
  return element;
};

const props = (overrides: Record<string, unknown> = {}) => () => ({
  rows: makeRows(),
  columns,
  rowKeyGetter: (row: Dept) => row.id,
  treeData,
  height: 300,
  ...overrides,
});

describe('React 版と同じツリーデータ', () => {
  it('描画と読み上げ・印とキーで開閉・閉じて隠れたアクティブセルは親へ', async () => {
    await expectParity({
      features: ['treeData'],
      props: props(),
      watch: ['onTreeRowOpenChange', 'onStateChange', 'onActiveCellChange'],
      // 1 回の開閉で onStateChange と onTreeRowOpenChange の両方を呼ぶ順番は React 版と違うことがある
      //   (docs/solid/README.md「残した違い(通知の順番)」)。
      callOrder: 'byName',
      steps: async (ctx) => {
        ctx.track('本社の行', () => ctx.container.querySelector('.ssg-body-row[data-pane="center"][data-row-key="a"]'));
        ctx.snapshot('はじめ(全部開く)');
        // 営業部の印を押して閉じる → もう一度押して開く。
        await ctx.act(() => {
          fireEvent.click(toggle(ctx, 1));
        });
        ctx.snapshot('営業部を閉じた');
        await ctx.act(() => {
          fireEvent.click(toggle(ctx, 1));
        });
        ctx.snapshot('営業部を開いた');
        // 木の列のセルで Alt+Shift+↑ / ↓。ほかの列では開閉しない。
        await click(ctx, 4, 'name');
        await pressInShell(ctx, 'ArrowUp', { altKey: true, shiftKey: true });
        ctx.snapshot('開発部を Alt+Shift+↑ で閉じた');
        await pressInShell(ctx, 'ArrowDown', { altKey: true, shiftKey: true });
        ctx.snapshot('開発部を Alt+Shift+↓ で開いた');
        await click(ctx, 4, 'budget');
        await pressInShell(ctx, 'ArrowUp', { altKey: true, shiftKey: true });
        ctx.snapshot('予算の列では開閉しない');
        // 第二課にアクティブセルを置いて本社を閉じる → アクティブセルは本社へ。
        await click(ctx, 3, 'note');
        await ctx.act(() => {
          call(ctx, 'setTreeRowOpen', 'a', false);
        });
        ctx.snapshot('本社を閉じた(アクティブセルは本社へ)');
        ctx.log('getActiveCell', call(ctx, 'getActiveCell'));
        ctx.log('closedTreeRows', (call(ctx, 'getState') as { closedTreeRows?: unknown }).closedTreeRows);
      },
    });
  });

  it('defaultOpenDepth・ハンドル(全部閉じる / 全部開く / revealRow)・initialState', async () => {
    await expectParity({
      features: ['treeData'],
      props: props({ treeData: { ...treeData, defaultOpenDepth: 1 } }),
      watch: ['onTreeRowOpenChange', 'onStateChange'],
      callOrder: 'byName',
      steps: async (ctx) => {
        ctx.snapshot('一番上だけ開く');
        await ctx.act(() => {
          call(ctx, 'collapseAllTreeRows');
        });
        ctx.snapshot('全部閉じた');
        await ctx.act(() => {
          call(ctx, 'revealRow', 'c1');
        });
        ctx.snapshot('基盤課まで開いた');
        ctx.log('closedTreeRows', (call(ctx, 'getState') as { closedTreeRows?: unknown }).closedTreeRows);
        await ctx.act(() => {
          call(ctx, 'expandAllTreeRows');
        });
        ctx.snapshot('全部開いた');
        await ctx.act(() => {
          call(ctx, 'applyState', { closedTreeRows: ['b'] });
        });
        ctx.snapshot('applyState で営業部を閉じた');
      },
    });
    await expectParity({
      features: ['treeData'],
      props: props({ initialState: { closedTreeRows: ['a'] } }),
      watch: ['onTreeRowOpenChange'],
      steps: async (ctx) => {
        ctx.snapshot('initialState で本社を閉じて始める');
      },
    });
  });

  it('子を持つ行の集計のセルは読み取り専用・renderCell の ctx・合計行・エクスポート', async () => {
    const renderColumns = [
      {
        ...columns[0],
        renderCell: (ctx: { value: unknown; tree?: { level: number; hasChildren: boolean; open: boolean } }) =>
          `${String(ctx.value)} [${ctx.tree ? `${ctx.tree.level}/${String(ctx.tree.hasChildren)}/${String(ctx.tree.open)}` : 'なし'}]`,
      },
      {
        ...columns[1],
        renderCell: (ctx: { value: unknown; tree?: { level: number } }) =>
          `合計 ${String(ctx.value)} (深さ ${String(ctx.tree?.level)})`,
      },
      columns[2],
    ];
    await expectParity({
      features: ['treeData', 'totalRow', 'export'],
      props: props({ columns: renderColumns, totalRow: true }),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        ctx.snapshot('renderCell と合計行');
        // 本社の予算(集計)で F2 → 開かない。第一課の予算は開く。
        await click(ctx, 0, 'budget');
        await pressInShell(ctx, 'F2');
        ctx.snapshot('本社の予算で F2(開かない)');
        await click(ctx, 2, 'budget');
        await pressInShell(ctx, 'F2');
        ctx.snapshot('第一課の予算で F2(開く)');
        await ctx.act(() => {
          const input = ctx.container.querySelector<HTMLInputElement>('.ssg-cell-editor-input');
          if (!input) {
            throw new Error(`[${ctx.framework}] エディタがありません`);
          }
          fireEvent.input(input, { target: { value: '150' } });
          fireEvent.keyDown(input, { key: 'Enter' });
        });
        ctx.snapshot('第一課の予算を 150 にした(親の集計が変わる)');
        ctx.log('getExportData', call(ctx, 'getExportData', { includeTotalRow: true }));
        ctx.log('exportCsv', call(ctx, 'exportCsv'));
        ctx.log('exportCsv(treeIndent)', call(ctx, 'exportCsv', { treeIndent: true }));
        ctx.log('exportCsv(treeIndent: "-")', call(ctx, 'exportCsv', { treeIndent: '-' }));
      },
    });
  });

  it('絞り込み(当たっていない親は薄く・親の集計は当たった行だけ)と並べ替え(きょうだいの中)', async () => {
    await expectParity({
      features: ['treeData', 'filtering'],
      props: props({ enableGlobalFilter: true }),
      watch: ['onTreeRowOpenChange'],
      steps: async (ctx) => {
        await ctx.act(() => {
          call(ctx, 'applyState', { filters: { globalText: '第二' } });
        }, 400);
        ctx.snapshot('「第二」で絞り込んだ');
        await ctx.act(() => {
          call(ctx, 'applyState', { filters: { globalText: '' } });
        }, 400);
        ctx.snapshot('絞り込みを外した');
        await ctx.act(() => {
          call(ctx, 'applyState', { sort: [{ columnKey: 'budget', direction: 'desc' }] });
        });
        ctx.snapshot('予算の降順(きょうだいの中で、親は集計値)');
        await ctx.act(() => {
          call(ctx, 'applyState', { sort: [{ columnKey: 'name', direction: 'asc' }] });
        });
        ctx.snapshot('部署の昇順');
      },
    });
  });

  it('親の名前で絞り込むと下の行もすべて当たった行・見出しのチェックボックスは当たった行だけを選ぶ(点検の案 A)', async () => {
    await expectParity({
      features: ['treeData', 'filtering'],
      props: props({ enableGlobalFilter: true, enableRowSelection: true }),
      watch: ['onRowSelectionChange'],
      steps: async (ctx) => {
        await ctx.act(() => {
          call(ctx, 'applyState', { filters: { globalText: '営業' } });
        }, 400);
        ctx.snapshot('「営業」で絞り込んだ(営業部の下の行も当たった行)');
        await ctx.act(() => {
          const corner = ctx.container.querySelector<HTMLElement>('.ssg-corner-cell');
          if (!corner) {
            throw new Error(`[${ctx.framework}] 見出しの角がありません`);
          }
          fireEvent.pointerDown(corner, pointer);
        });
        ctx.snapshot('見出しのチェックボックスで当たった行を選んだ');
        ctx.log('getSelectedRowKeys', call(ctx, 'getSelectedRowKeys'));
      },
    });
  });

  it('集計のセルの目印(クラスと ctx.tree.aggregate)・閉じた親の行番号の未保存の点(点検の案 A)', async () => {
    const styledColumns = [
      columns[0],
      {
        ...columns[1],
        cellClassName: (ctx: { tree?: { level: number; aggregate: boolean } }) =>
          ctx.tree ? `lv-${ctx.tree.level}${ctx.tree.aggregate ? ' agg' : ''}` : undefined,
      },
      columns[2],
    ];
    await expectParity({
      features: ['treeData', 'changeTracking'],
      props: props({ columns: styledColumns, trackChanges: true }),
      watch: ['onRowsChange', 'onChangesChange'],
      steps: async (ctx) => {
        ctx.snapshot('集計のセルの目印');
        await click(ctx, 2, 'budget');
        await pressInShell(ctx, 'F2');
        await ctx.act(() => {
          const input = ctx.container.querySelector<HTMLInputElement>('.ssg-cell-editor-input');
          if (!input) {
            throw new Error(`[${ctx.framework}] エディタがありません`);
          }
          fireEvent.input(input, { target: { value: '150' } });
          fireEvent.keyDown(input, { key: 'Enter' });
        });
        ctx.snapshot('第一課の予算を打ち直した');
        await ctx.act(() => {
          call(ctx, 'setTreeRowOpen', 'b', false);
        });
        ctx.snapshot('営業部を閉じた(営業部の行番号に点)');
        await ctx.act(() => {
          call(ctx, 'setTreeRowOpen', 'a', false);
        });
        ctx.snapshot('本社も閉じた(本社の行番号に点)');
        await ctx.act(() => {
          call(ctx, 'setTreeRowOpen', 'a', true);
        });
        ctx.snapshot('本社を開いた(閉じたままの営業部へ点が移る)');
      },
    });
  });

  it('検索は閉じた中の行にも当たり、その結果へ移るときに親を開く', async () => {
    await expectParity({
      features: ['treeData', 'find'],
      props: props({ find: true }),
      watch: ['onTreeRowOpenChange', 'onFindChange'],
      steps: async (ctx) => {
        await ctx.act(() => {
          call(ctx, 'collapseAllTreeRows');
        });
        await ctx.act(() => {
          call(ctx, 'openFind', '課');
        }, 200);
        ctx.snapshot('「課」を探した(最初の結果まで開く)');
        ctx.log('getActiveCell', call(ctx, 'getActiveCell'));
        await ctx.act(() => {
          call(ctx, 'findNext');
        }, 100);
        await ctx.act(() => {
          call(ctx, 'findNext');
        }, 100);
        ctx.snapshot('3 つ目の結果(開発部も開く)');
        ctx.log('getActiveCell(3 つ目)', call(ctx, 'getActiveCell'));
      },
    });
  });

  it('木の列のセルの入力欄は字下げと印の右から始まる', async () => {
    await expectParity({
      features: ['treeData'],
      props: props(),
      steps: async (ctx) => {
        await click(ctx, 2, 'name');
        await pressInShell(ctx, 'F2');
        ctx.snapshot('第一課の部署で F2');
        await ctx.act(() => {
          const input = ctx.container.querySelector<HTMLInputElement>('.ssg-cell-editor-input');
          if (input) {
            fireEvent.keyDown(input, { key: 'Escape' });
          }
        });
        await click(ctx, 0, 'name');
        await pressInShell(ctx, 'F2');
        ctx.snapshot('本社の部署で F2(字下げなし・印のぶん)');
      },
    });
  });

  it('木の列に aggFunc を書いても子を持つ行は自分の名前(合計行に個数)・編集できる', async () => {
    await expectParity({
      features: ['treeData', 'totalRow'],
      props: props({ columns: [{ ...columns[0], aggFunc: 'count' }, columns[1], columns[2]], totalRow: true }),
      steps: async (ctx) => {
        ctx.snapshot('木の列に count');
        await click(ctx, 0, 'name');
        await pressInShell(ctx, 'F2');
        ctx.snapshot('本社の部署で F2(開く)');
      },
    });
  });

  it('見直しで直したもの: 今と同じ開閉は知らせない・閉じた直後の revealRow・集計のセルの検査の印と条件付き書式', async () => {
    await expectParity({
      features: ['treeData'],
      props: props(),
      watch: ['onTreeRowOpenChange'],
      steps: async (ctx) => {
        // 開いている行をまた開いても知らせない(TDA-4)。
        await ctx.act(() => {
          call(ctx, 'setTreeRowOpen', 'a', true);
        });
        // 本社だけ閉じて基盤課を見せる: 知らせるのは本社だけ(開発部は開いたまま隠れていた。TDA-4 / TDB-2)。
        await ctx.act(() => {
          call(ctx, 'setTreeRowOpen', 'a', false);
        });
        await ctx.act(() => {
          call(ctx, 'revealRow', 'c1');
        });
        ctx.snapshot('本社を閉じてから基盤課を見せた');
        // 同じ操作の中で全部閉じた直後でも見せる(TDA-1)。
        await ctx.act(() => {
          call(ctx, 'collapseAllTreeRows');
          call(ctx, 'revealRow', 'b2');
        });
        ctx.snapshot('全部閉じた直後に第二課を見せた');
      },
    });
    const seen: Record<string, Record<string, unknown>> = { react: {}, solid: {} };
    await expectParity({
      features: ['treeData', 'conditionalFormat'],
      props: (framework) => ({
        ...props()(),
        rows: makeRows().map((row) => (row.id === 'a' ? { ...row, budget: 5000 } : row)),
        columns: [
          columns[0],
          {
            ...columns[1],
            editor: { type: 'number', max: 1000 },
            conditionalFormat: { dataBar: { color: 'red' }, colorScale: {} },
            cellClassName: (ctx: { rowKey: unknown; value: unknown }) => {
              seen[framework][String(ctx.rowKey)] = ctx.value;
              return undefined;
            },
          },
          columns[2],
        ],
      }),
      steps: async (ctx) => {
        ctx.snapshot('集計のセルに検査の印と条件付き書式を付けない(TDA-2)');
        ctx.log('getInvalidCells', call(ctx, 'getInvalidCells'));
      },
    });
    expect(seen.react.a).toBe(600);
    expect(seen.solid.a).toBe(600);
  });

  it('rows の差し替え・treeData の付け外し', async () => {
    await expectParity({
      features: ['treeData'],
      props: props(),
      watch: ['onTreeRowOpenChange'],
      steps: async (ctx) => {
        await ctx.act(() => {
          call(ctx, 'setTreeRowOpen', 'b', false);
        });
        // 行を足す(閉じた営業部の下に第三課、本社の下に新しい総務部)。
        await ctx.setProps({
          rows: [
            ...makeRows(),
            { id: 'b3', parentId: 'b', name: '第三課', budget: 40 },
            { id: 'e', parentId: 'a', name: '総務部', budget: 10 },
          ],
        });
        ctx.snapshot('行を足した(閉じた営業部はそのまま)');
        await ctx.setProps({ treeData: undefined });
        ctx.snapshot('treeData を外した(平らな表)');
        await ctx.setProps({ treeData });
        ctx.snapshot('treeData を付け直した');
      },
    });
  });
});