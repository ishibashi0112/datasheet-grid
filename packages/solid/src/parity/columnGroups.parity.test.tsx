// 列のグループ(1.6.0 / 列見出しの多段化。columnGroups)を React 版と Solid 版で比べる。React 版の結合テストは
//   packages/react/src/SpreadsheetGrid.columnGroups.integration.test.tsx(実ブラウザは audit/harness/t-header-groups.mjs)。
//   段の描画と読み上げ・上まで伸ばす列見出し・固定の境目での分割・開閉(ボタン / applyState / initialState / 通知 /
//   getState)・見出しを押して中の列を選ぶ・右端を引いて中の列の幅を比のまま変える・エクスポート・列見出しとグループの
//   ドラッグ・ツールパネルの「列」タブ・機能なしの構成を見る。
import { beforeAll, describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { fireEvent } from '@solidjs/testing-library';
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid-core/testing';
import { expectParity, type ParityContext } from './harness';

type Row = { id: number; name: string; qty: number; price: number; category: string; status: string };
type ColumnLike = { key: string; pinned?: string; visible?: boolean };

const columns = [
  { key: 'id', title: 'ID', width: 60, pinned: 'left' },
  { key: 'name', title: '名前', width: 100 },
  { key: 'qty', title: '数量', width: 80 },
  { key: 'price', title: '単価', width: 120 },
  { key: 'category', title: 'カテゴリ', width: 90 },
  { key: 'status', title: '状態', width: 70, pinned: 'right' },
];
const rows: Row[] = Array.from({ length: 6 }, (_, i) => ({
  id: i + 1,
  name: `品目 ${i + 1}`,
  qty: i * 2,
  price: 100 + i * 10,
  category: i % 2 === 0 ? 'A' : 'B',
  status: i % 3 === 0 ? 'open' : 'closed',
}));
const groups = [
  { key: 'product', title: '商品', children: ['id', 'name'] },
  {
    key: 'sales',
    title: '売上',
    collapsible: { keep: ['price'] },
    children: [{ key: 'amount', title: '金額', children: ['qty', 'price'] }, 'category'],
  },
];

beforeAll(async () => {
  installJsdomLayoutStubs({ width: 800, height: 400 });
  // React 版の後から読み込むポップアップ(ツールパネル)を先に読む(Solid 版は vitest.setup.ts で読む)。
  const reactLite = (await import(/* @vite-ignore */ new URL('../../../react/src/lite.ts', import.meta.url).pathname)) as {
    preloadGridPopups: () => Promise<void>;
  };
  await reactLite.preloadGridPopups();
});

const pointer = { button: 0, pointerId: 1, isPrimary: true, pointerType: 'mouse' };
const call = (ctx: ParityContext, name: string, ...args: unknown[]) =>
  (ctx.handle()[name] as unknown as (...a: unknown[]) => unknown)(...args);
const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
const groupCells = (ctx: ParityContext, key: string) =>
  Array.from(ctx.container.querySelectorAll<HTMLElement>(`[data-ssg-col-group="${key}"]`));
const groupCell = (ctx: ParityContext, key: string, index = 0) => {
  const element = groupCells(ctx, key)[index];
  if (!element) {
    throw new Error(`[${ctx.framework}] グループの見出しがありません: ${key}`);
  }
  return element;
};
const baseProps = () => ({
  rows,
  columns,
  rowKeyGetter: (row: Row) => row.id,
  rowHeight: 30,
  headerHeight: 40,
  columnGroupHeaderHeight: 28,
  columnGroups: groups,
  height: 320,
});
const describeColumns = (next: readonly ColumnLike[] | null) =>
  next === null
    ? 'なし'
    : next
        .map((column) => `${column.key}${column.pinned ? `:${column.pinned}` : ''}${column.visible === false ? ':hidden' : ''}`)
        .join(' ');

describe('列のグループ: 描画・開閉・選択・状態・エクスポート', () => {
  it('段の描画と読み上げ、開閉のボタン・applyState、見出しを押して選ぶ・Shift で広げる、getState とエクスポート', async () => {
    await expectParity({
      features: ['columnGroups', 'export'],
      watch: ['onColumnGroupOpenChange', 'onStateChange'],
      props: baseProps,
      steps: async (ctx) => {
        ctx.snapshot('はじめ');
        // 見出しを押すと中の列を選ぶ(金額 = 数量と単価)。
        await ctx.act(() => {
          fireEvent.pointerDown(groupCell(ctx, 'amount'), pointer);
          fireEvent.pointerUp(window, pointer);
        });
        ctx.log('金額を押した選択', call(ctx, 'getSelection'));
        ctx.snapshot('金額を選んだ');
        // Shift で中央の「商品」まで広げる。
        await ctx.act(() => {
          fireEvent.pointerDown(groupCell(ctx, 'product', 1), { ...pointer, shiftKey: true });
          fireEvent.pointerUp(window, { ...pointer, shiftKey: true });
        });
        ctx.log('Shift で広げた選択', call(ctx, 'getSelection'));
        // 開閉のボタンで閉じる(keep の単価だけ残る)。
        await ctx.act(async () => {
          const button = groupCell(ctx, 'sales').querySelector<HTMLElement>('.ssg-col-group-toggle');
          if (!button) {
            throw new Error(`[${ctx.framework}] 開閉のボタンがありません`);
          }
          fireEvent.pointerDown(button, pointer);
          fireEvent.click(button, { detail: 1 });
          await nextFrame();
        });
        ctx.log('閉じた後の状態', call(ctx, 'getState'));
        ctx.snapshot('売上を閉じた');
        ctx.log('閉じたままのエクスポート', call(ctx, 'getExportData', { includeColumnGroups: true }));
        // applyState で開く。
        await ctx.act(() => {
          call(ctx, 'applyState', { closedColumnGroups: [] });
        });
        ctx.snapshot('applyState で開いた');
        // setColumnGroupOpen で閉じて開く。
        await ctx.act(() => {
          call(ctx, 'setColumnGroupOpen', 'sales', false);
        });
        ctx.log('setColumnGroupOpen(false) の後', call(ctx, 'getState'));
        await ctx.act(() => {
          call(ctx, 'setColumnGroupOpen', 'sales', true);
        });
        ctx.log('エクスポート(段あり)', call(ctx, 'getExportData', { includeColumnGroups: true }));
        ctx.log('CSV(段あり)', call(ctx, 'exportCsv', { includeColumnGroups: true }));
        ctx.log('CSV(既定)', call(ctx, 'exportCsv'));
      },
    });
  });

  it('開閉してもアクティブセルと選択は列の key に付いていき、セルの選択から Shift でグループまで広げる', async () => {
    // 1.6.0 の実アプリの点検 G1-01 / G1-02。
    await expectParity({
      features: ['columnGroups'],
      watch: ['onActiveCellChange'],
      props: baseProps,
      steps: async (ctx) => {
        const colOf = (key: string) => call(ctx, 'getColIndex', key) as number;
        await ctx.act(() => {
          call(ctx, 'selectRange', { start: { row: 0, col: colOf('qty') }, end: { row: 2, col: colOf('category') } });
        });
        await ctx.act(() => {
          call(ctx, 'setColumnGroupOpen', 'sales', false);
        });
        ctx.log('閉じた後の選択', { selection: call(ctx, 'getSelection'), active: call(ctx, 'getActiveCell') });
        await ctx.act(() => {
          call(ctx, 'setColumnGroupOpen', 'sales', true);
        });
        ctx.log('開いた後の選択', { selection: call(ctx, 'getSelection'), active: call(ctx, 'getActiveCell') });
        // セルを選んでから Shift でグループの見出しを押す。
        await ctx.act(() => {
          call(ctx, 'selectCell', 1, colOf('name'));
        });
        await ctx.act(() => {
          fireEvent.pointerDown(groupCell(ctx, 'amount'), { ...pointer, shiftKey: true });
          fireEvent.pointerUp(window, { ...pointer, shiftKey: true });
        });
        ctx.log('セルから Shift で広げた選択', call(ctx, 'getSelection'));
        // 右のグループを押してから左のグループを Shift で押す(起点のグループは丸ごと残す)。
        await ctx.act(() => {
          fireEvent.pointerDown(groupCell(ctx, 'amount'), pointer);
          fireEvent.pointerUp(window, pointer);
        });
        await ctx.act(() => {
          fireEvent.pointerDown(groupCell(ctx, 'product', 1), { ...pointer, shiftKey: true });
          fireEvent.pointerUp(window, { ...pointer, shiftKey: true });
        });
        ctx.log('左へ Shift で広げた選択', call(ctx, 'getSelection'));
      },
    });
  });

  it('列メニューの一番上の開閉の項目と、固定を外した列を同じグループへ戻すこと', async () => {
    // 1.6.0 の実アプリの点検 G5-02 / G3-04。数量を左へ固定して並びの先頭へ引いた後の形から始める。
    const menuItems = () =>
      Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"], [role="menuitemradio"]')).map(
        (element) => element.textContent ?? '',
      );
    const menuItem = (label: string) =>
      Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"], [role="menuitemradio"]')).find(
        (element) => element.textContent?.replace(/[›✓]/g, '').trim() === label,
      );
    const click = async (ctx: ParityContext, label: string) => {
      await ctx.act(async () => {
        const element = menuItem(label);
        if (!element) {
          throw new Error(`[${ctx.framework}] 「${label}」がありません: ${menuItems().join(' / ')}`);
        }
        fireEvent.click(element, { detail: 1 });
        await nextFrame();
      });
    };
    const openMenu = async (ctx: ParityContext, key: string) => {
      await ctx.act(() => {
        call(ctx, 'setActiveCell', { row: 0, col: call(ctx, 'getColIndex', key) });
      });
      await ctx.act(async () => {
        fireEvent.keyDown(ctx.shell(), { key: 'ArrowDown', altKey: true });
        await nextFrame();
      });
    };
    await expectParity({
      features: ['columnGroups', 'columnMenu'],
      watch: ['onColumnGroupOpenChange', 'onColumnsChange'],
      props: () => ({
        ...baseProps(),
        columns: [{ ...columns[2]!, pinned: 'left' }, ...columns.filter((column) => column.key !== 'qty')],
        enableColumnMenu: true,
        onColumnsChange: () => {},
      }),
      steps: async (ctx) => {
        await openMenu(ctx, 'qty');
        ctx.log('数量のメニュー', menuItems());
        await click(ctx, '列の固定');
        await click(ctx, '固定しない');
        await openMenu(ctx, 'category');
        ctx.log('カテゴリのメニュー', menuItems());
        await click(ctx, '売上 を閉じる');
        ctx.log('閉じた後', call(ctx, 'getState'));
        await openMenu(ctx, 'price');
        ctx.log('単価のメニュー', menuItems());
        await click(ctx, '売上 を開く');
        ctx.snapshot('開き直した');
      },
    });
  });

  it('同じ名前の列は、バーの並べ替えの文とフィルターの一覧でグループの名前を前に付ける(G2-03)', async () => {
    await expectParity({
      features: ['columnGroups', 'filtering', 'toolPanel'],
      props: () => ({
        ...baseProps(),
        columns: columns.map((column) =>
          column.key === 'category'
            ? { ...column, title: '単価', filterType: 'text' }
            : column.key === 'price'
              ? { ...column, filterType: 'number' }
              : column,
        ),
        enableColumnFilter: true,
        showTopBarSummary: true,
      }),
      steps: async (ctx) => {
        await ctx.act(() => {
          call(ctx, 'applyState', {
            sort: [
              { columnKey: 'price', direction: 'asc' },
              { columnKey: 'category', direction: 'desc' },
            ],
            filters: { columnFilters: { category: { kind: 'text', value: 'A' } } },
          });
        });
        ctx.log('上のバー', ctx.container.querySelector('.ssg-bar--top')?.textContent ?? null);
        expect(ctx.container.querySelector('.ssg-bar--top')?.textContent).toContain('金額 › 単価');
        await ctx.act(async () => {
          call(ctx, 'openFilterManager');
          await nextFrame();
        });
        ctx.log('フィルターの一覧', document.querySelector('[role="dialog"]')?.textContent ?? null);
        expect(document.querySelector('[role="dialog"]')?.textContent).toContain('売上 › 単価');
      },
    });
  });

  it('initialState で閉じて始め(最初は通知しない)、headerAlign / className / renderHeader が見出しに効く', async () => {
    await expectParity({
      features: ['columnGroups'],
      watch: ['onColumnGroupOpenChange'],
      props: (framework) => ({
        ...baseProps(),
        initialState: { closedColumnGroups: ['sales'] },
        columnGroups: [
          {
            key: 'product',
            title: '商品',
            headerAlign: 'right',
            className: 'my-group',
            children: ['id', 'name'],
          },
          {
            key: 'sales',
            title: '売上',
            headerAlign: 'center',
            collapsible: true,
            renderHeader:
              framework === 'react'
                ? ({ group, width, open }: { group: { title?: string }; width: number; open: boolean }) =>
                    createElement('span', { 'data-testid': 'custom' }, `${group.title}:${width}:${open ? '開' : '閉'}`)
                : (context: { group: { title?: string }; width: number; open: boolean }) => (
                    <span data-testid="custom">{`${context.group.title}:${context.width}:${context.open ? '開' : '閉'}`}</span>
                  ),
            children: ['qty', 'price', 'category'],
          },
        ],
      }),
      steps: async (ctx) => {
        ctx.snapshot('閉じて始めた');
        await ctx.act(() => {
          call(ctx, 'setColumnGroupOpen', 'sales', true);
        });
        ctx.snapshot('開いた(renderHeader の幅と開閉が変わる)');
      },
    });
  });
});

describe('列のグループ: renderHeader の中身', () => {
  // 1.6.0 のレビュー: Solid 版はセルの選択や幅の変化のたびにグループのセルを作り直し、renderHeader の中身まで作り直していた
  //   (入力欄のフォーカスが外れ、ボタンが押せなかった)。中のボタンを押しても列を選ばない(列見出しの V-16 と同じ)。
  it('選択や幅が変わっても作り直さず、中のボタンを押しても列を選ばない', async () => {
    await expectParity({
      features: ['columnGroups'],
      watch: ['onStateChange'],
      props: (framework) => ({
        ...baseProps(),
        columnGroups: [
          { key: 'product', title: '商品', children: ['id', 'name'] },
          {
            key: 'sales',
            title: '売上',
            renderHeader:
              framework === 'react'
                ? () =>
                    createElement('span', { className: 'my-head' }, [
                      createElement('input', { key: 'i', className: 'my-input', 'aria-label': '絞り込み' }),
                      createElement('button', { key: 'b', type: 'button', className: 'my-button' }, '詳細'),
                    ])
                : () => (
                    <span class="my-head">
                      <input class="my-input" aria-label="絞り込み" />
                      <button type="button" class="my-button">
                        詳細
                      </button>
                    </span>
                  ),
            children: ['qty', 'price', 'category'],
          },
        ],
      }),
      steps: async (ctx) => {
        const input = () => ctx.container.querySelector<HTMLInputElement>('.my-input');
        ctx.track('入力欄', input);
        ctx.track('ボタン', () => ctx.container.querySelector('.my-button'));
        await ctx.act(() => {
          input()?.focus();
        });
        await ctx.act(() => {
          call(ctx, 'selectCell', 1, 1);
        });
        ctx.snapshot('セルを選ぶ(入力欄のフォーカスはそのまま)');
        await ctx.act(() => {
          call(ctx, 'applyState', { columnWidths: { qty: 140 } });
        });
        ctx.snapshot('幅を変える');
        await ctx.act(() => {
          const button = ctx.container.querySelector<HTMLElement>('.my-button');
          if (!button) {
            throw new Error(`[${ctx.framework}] ボタンがありません`);
          }
          fireEvent.pointerDown(button, pointer);
          fireEvent.pointerUp(window, pointer);
        });
        ctx.snapshot('中のボタンを押す(列は選ばない)');
      },
    });
  });
});

describe('列のグループ: 幅', () => {
  it('右端を引くと中の見えている列の幅を今の比のまま変える', async () => {
    await expectParity({
      features: ['columnGroups'],
      watch: ['onStateChange'],
      props: baseProps,
      steps: async (ctx) => {
        await ctx.act(() => {
          const handle = groupCell(ctx, 'amount').querySelector<HTMLElement>('.ssg-header-resize');
          if (!handle) {
            throw new Error(`[${ctx.framework}] 幅の把手がありません`);
          }
          fireEvent.pointerDown(handle, { ...pointer, clientX: 500 });
          fireEvent.pointerMove(window, { ...pointer, clientX: 600 });
        });
        ctx.snapshot('引いている');
        await ctx.act(() => {
          fireEvent.pointerUp(window, { ...pointer, clientX: 600 });
        });
        ctx.log('列の幅', (call(ctx, 'getState') as { columnWidths: unknown }).columnWidths);
        ctx.snapshot('離した');
      },
    });
  });
});

describe('列のグループ: 列見出しとグループのドラッグ', () => {
  // jsdom の要素の矩形はどれも (0, 0)〜(800, 400) なので、ポインタはいつも左の固定ペインの先頭にいる扱いになる(interaction の
  //   並べ替えの場面と同じ)。売上の列が無い左のペインへは数量をどこへでも置け(固定の境目をまたぐ)、続く単価は数量の隣へ、
  //   中央の「商品」(名前)は左の ID の隣へ寄る(グループの外へは置けない)。
  it.each([
    ['ghost', 'ghost'],
    ['live', 'live'],
  ])('列はグループの外へ置けず、グループの掴み手でグループごと動かす(%s)', async (_label, columnDragMotion) => {
    let latest: readonly ColumnLike[] | null = null;
    await expectParity({
      features: ['columnGroups', 'columnReorder'],
      props: () => ({
        ...baseProps(),
        columnDragMotion,
        onColumnsChange: (next: readonly ColumnLike[]) => {
          latest = next;
        },
      }),
      steps: async (ctx) => {
        const commit = async (label: string) => {
          ctx.log(`onColumnsChange(${label})`, describeColumns(latest));
          if (latest !== null) {
            await ctx.setProps({ columns: latest });
          }
          latest = null;
          await ctx.act(() => {}, 450);
          ctx.snapshot(label);
        };
        ctx.snapshot('はじめ(掴み手あり)');
        const dragColumn = async (key: string, label: string) => {
          await ctx.act(() => {
            const grip = ctx.header(key).querySelector('.ssg-header-grip');
            if (!grip) {
              throw new Error(`[${ctx.framework}] grip がありません: ${key}`);
            }
            fireEvent.pointerDown(grip, { ...pointer, clientX: 300, clientY: 70 });
            fireEvent.pointerMove(window, { ...pointer, clientX: 260, clientY: 70 });
            fireEvent.pointerMove(window, { ...pointer, clientX: 30, clientY: 70 });
          });
          ctx.snapshot(`${label}(引いている)`);
          await ctx.act(() => {
            fireEvent.pointerUp(window, { ...pointer, clientX: 30, clientY: 70 });
          });
          await commit(label);
        };
        await dragColumn('qty', '数量を左のペインへ(売上の列が無いのでどこでも)');
        await dragColumn('price', '単価を左のペインへ(数量の隣へ)');
        // 中央の「商品」の掴み手で、中央にある商品の列(名前)を左のペインへ(左の ID の隣へ寄る)。
        await ctx.act(() => {
          const grip = groupCell(ctx, 'product', 1).querySelector('.ssg-col-group-grip');
          if (!grip) {
            throw new Error(`[${ctx.framework}] グループの掴み手がありません`);
          }
          fireEvent.pointerDown(grip, { ...pointer, clientX: 150, clientY: 10 });
          fireEvent.pointerMove(window, { ...pointer, clientX: 120, clientY: 10 });
          fireEvent.pointerMove(window, { ...pointer, clientX: 50, clientY: 10 });
        });
        ctx.snapshot('商品を引いている');
        await ctx.act(() => {
          fireEvent.pointerUp(window, { ...pointer, clientX: 50, clientY: 10 });
        });
        await commit('中央の商品を左へ(ID の隣へ)');
        // 売上を閉じてから売上の掴み手で引き、Escape でやめる。
        await ctx.act(() => {
          call(ctx, 'setColumnGroupOpen', 'sales', false);
        });
        await ctx.act(() => {
          const grip = groupCell(ctx, 'sales').querySelector('.ssg-col-group-grip');
          if (!grip) {
            throw new Error(`[${ctx.framework}] 売上の掴み手がありません`);
          }
          fireEvent.pointerDown(grip, { ...pointer, clientX: 400, clientY: 10 });
          fireEvent.pointerMove(window, { ...pointer, clientX: 300, clientY: 10 });
          fireEvent.pointerMove(window, { ...pointer, clientX: 40, clientY: 10 });
        });
        ctx.snapshot('閉じた売上を引いている');
        await ctx.act(() => {
          ctx.log('Escape を止めたか', !fireEvent.keyDown(ctx.shell(), { key: 'Escape' }));
        }, 450);
        await ctx.act(() => {
          fireEvent.pointerUp(window, { ...pointer, clientX: 40, clientY: 10 });
        });
        await commit('Escape の後に離す');
        // onColumnsChange を外すと掴み手も消える。
        await ctx.setProps({ onColumnsChange: undefined });
        ctx.snapshot('onColumnsChange なし');
      },
    });
  }, 20_000);
});

describe('列のグループ: ツールパネルの「列」タブ', () => {
  const panel = () => document.querySelector<HTMLElement>('.ssg-toolpanel');
  const allInPanel = <E extends Element = HTMLElement>(selector: string): E[] =>
    Array.from(panel()?.querySelectorAll<E>(selector) ?? []);
  const tab = (label: string) =>
    allInPanel<HTMLButtonElement>('[role="tab"]').find((el) => el.textContent?.startsWith(label)) ?? null;
  const groupToggle = (key: string) =>
    panel()?.querySelector<HTMLButtonElement>(`[data-chooser-group="${key}"] > .ssg-chooser-group-heading button`) ?? null;
  const click = async (ctx: ParityContext, element: HTMLElement | null | undefined, what: string) => {
    await ctx.act(async () => {
      if (!element) {
        throw new Error(`[${ctx.framework}] ${what}がありません`);
      }
      fireEvent.click(element, { detail: 1 });
      await nextFrame();
    });
  };

  it('グループごとにまとめ、グループのチェックで中の列をまとめて表示 / 非表示、グループの名前で探せる', async () => {
    let latest: readonly ColumnLike[] | null = null;
    await expectParity({
      features: ['columnGroups', 'toolPanel', 'filtering', 'columnMenu'],
      props: () => ({
        ...baseProps(),
        onColumnsChange: (next: readonly ColumnLike[]) => {
          latest = next;
        },
      }),
      steps: async (ctx) => {
        const commit = async (label: string) => {
          ctx.log(`onColumnsChange(${label})`, describeColumns(latest));
          if (latest !== null) {
            await ctx.setProps({ columns: latest });
          }
          latest = null;
          ctx.snapshot(label);
        };
        await ctx.act(() => {
          call(ctx, 'openFilterManager');
        });
        await click(ctx, tab('列'), '列のタブ');
        await ctx.act(() => {}, 60);
        ctx.snapshot('列のタブ');
        await click(ctx, groupToggle('sales'), '売上のチェック');
        await commit('売上を隠した');
        // 金額の中の数量だけ戻す(売上は mixed)。
        const qtyToggle = allInPanel<HTMLButtonElement>('[data-chooser-group="amount"] .ssg-chooser-row .ssg-chooser-toggle')[0];
        await click(ctx, qtyToggle, '数量');
        await commit('数量を戻した');
        await click(ctx, groupToggle('sales'), '売上のチェック(mixed)');
        await commit('売上をすべて表示');
        // グループの名前で探す。
        await ctx.act(() => {
          const input = panel()?.querySelector<HTMLInputElement>('.ssg-chooser-search-input');
          if (input) {
            fireEvent.input(input, { target: { value: '金額' } });
          }
        });
        ctx.snapshot('「金額」で探した');
      },
    });
  });
});

describe('列のグループ: 機能なし', () => {
  it('機能セットに columnGroups が無ければ段を出さない(開発時に警告)', async () => {
    await expectParity({
      features: [],
      allowMissingFeatures: ['columnGroups'],
      props: baseProps,
      steps: async (ctx) => {
        ctx.snapshot('機能なし');
      },
    });
  });
});