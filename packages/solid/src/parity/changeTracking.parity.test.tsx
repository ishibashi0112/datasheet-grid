// 追加(1.8.0 / 変更の追跡): React 版と Solid 版の trackChanges を同じ操作で動かして、DOM と通知が同じかを見ます。セルの三角・
//   行番号の点・下部バーの件数・ツールチップの文字・値を戻したら消える・元に戻す / やり直す・外からの差し替え・保存済みにする /
//   取り消す・右クリックの「変更を取り消す」・切り替え・開発時の警告。
import { beforeAll, describe, it } from 'vitest';
import { fireEvent } from '@solidjs/testing-library';
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid-core/testing';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid-core';
import { expectParity, type ParityContext } from './harness';

type Row = { id: number; name: string; qty: number; done: boolean };

beforeAll(() => {
  installJsdomLayoutStubs({ width: 900, height: 400 });
});

const makeRows = (): Row[] =>
  Array.from({ length: 6 }, (_, i) => ({ id: i + 1, name: `品目 ${i + 1}`, qty: (i + 1) * 10, done: false }));

const columns = [
  { key: 'id', title: 'ID', width: 60, readOnly: true },
  { key: 'name', title: '品名', width: 140 },
  { key: 'qty', title: '数量', width: 100, editor: { type: 'number' }, valueFormatter: ({ value }: { value: unknown }) => `${String(value)} 個` },
  { key: 'done', title: '済', width: 60, editor: { type: 'checkbox' } },
  // 計算列(追わない)。
  { key: 'total', title: '合計', width: 100, getValue: (row: Row) => row.qty * 2 },
];

const pointer = { button: 0, pointerId: 1, isPrimary: true, pointerType: 'mouse' };
const call = (ctx: ParityContext, name: string, ...args: unknown[]) =>
  (ctx.handle()[name] as unknown as (...a: unknown[]) => unknown)(...args);

const click = async (ctx: ParityContext, row: number, key: string) => {
  await ctx.act(() => {
    const target = ctx.cell(row, key);
    fireEvent.pointerDown(target, pointer);
    fireEvent.pointerUp(window, pointer);
    fireEvent.click(target, pointer);
  });
};
const editorInput = (ctx: ParityContext): HTMLInputElement => {
  const element = ctx.container.querySelector<HTMLInputElement>('.ssg-cell-editor-input');
  if (!element) {
    throw new Error(`[${ctx.framework}] エディタがありません`);
  }
  return element;
};
// セルを押して F2 で開き、値を入れて Enter で確定する。
const edit = async (ctx: ParityContext, row: number, key: string, value: string) => {
  await click(ctx, row, key);
  await ctx.act(() => {
    fireEvent.keyDown(ctx.shell(), { key: 'F2' });
  });
  await ctx.act(() => {
    fireEvent.input(editorInput(ctx), { target: { value } });
  });
  await ctx.act(() => {
    fireEvent.keyDown(editorInput(ctx), { key: 'Enter' });
  });
};
const pressInShell = async (ctx: ParityContext, key: string, init: Record<string, unknown> = {}) => {
  await ctx.act(() => {
    fireEvent.keyDown(ctx.shell(), { key, ...init });
  });
};

const props = (overrides: Record<string, unknown> = {}) => () => ({
  rows: makeRows(),
  columns,
  rowKeyGetter: (row: Row) => row.id,
  trackChanges: true,
  height: 300,
  ...overrides,
});

describe('React 版と同じ変更の追跡', () => {
  it('印・件数・説明、値を戻したら消える、元に戻す / やり直す、getChanges', async () => {
    await expectParity({
      features: ['changeTracking'],
      props: props(),
      watch: ['onRowsChange', 'onChangesChange'],
      steps: async (ctx) => {
        ctx.snapshot('はじめ(印なし)');
        await edit(ctx, 1, 'name', 'ボルト');
        ctx.snapshot('品名を変えた');
        await edit(ctx, 1, 'qty', '25');
        ctx.snapshot('同じ行の数量も変えた');
        await click(ctx, 3, 'done');
        await pressInShell(ctx, ' ');
        ctx.snapshot('チェックボックスを Space で');
        ctx.log('getChanges', call(ctx, 'getChanges'));
        await edit(ctx, 1, 'name', '品目 2');
        ctx.snapshot('品名を元の値へ打ち直した(三角が消える)');
        await pressInShell(ctx, 'z', { ctrlKey: true });
        ctx.snapshot('元に戻す');
        await pressInShell(ctx, 'y', { ctrlKey: true });
        ctx.snapshot('やり直す');
        ctx.log('getChanges(やり直した後)', call(ctx, 'getChanges'));
      },
    });
  });

  it('保存済みにする(送った内容だけ)・取り消す(元に戻すで戻る)', async () => {
    await expectParity({
      features: ['changeTracking'],
      props: props(),
      watch: ['onRowsChange', 'onChangesChange'],
      steps: async (ctx) => {
        await edit(ctx, 0, 'name', 'A');
        await edit(ctx, 2, 'qty', '7');
        const sent = call(ctx, 'getChanges');
        // 送った後に打ち直したセルは未保存のまま。
        await edit(ctx, 0, 'name', 'B');
        await ctx.act(() => {
          call(ctx, 'markChangesSaved', sent);
        });
        ctx.snapshot('送った内容だけ保存済み');
        ctx.log('getChanges(保存済みにした後)', call(ctx, 'getChanges'));
        await edit(ctx, 4, 'name', 'C');
        await ctx.act(() => {
          call(ctx, 'revertChanges', [5]);
        });
        ctx.snapshot('行 5 を取り消した');
        await ctx.act(() => {
          call(ctx, 'revertChanges');
        });
        ctx.snapshot('すべて取り消した');
        await pressInShell(ctx, 'z', { ctrlKey: true });
        ctx.snapshot('取り消しを元に戻した');
        await ctx.act(() => {
          call(ctx, 'markChangesSaved');
        });
        ctx.snapshot('すべて保存済み');
      },
    });
  });

  it('外からの差し替え(触っていない列は外の値・変えた列は保存済みの値を残す)・切り替え', async () => {
    await expectParity({
      features: ['changeTracking'],
      props: props(),
      watch: ['onChangesChange'],
      steps: async (ctx) => {
        await edit(ctx, 1, 'name', 'ボルト');
        const current = ctx.rows() as Row[];
        await ctx.setProps({
          rows: current.map((row) => (row.id === 2 ? { ...row, qty: 999 } : row.id === 3 ? { ...row, name: '外' } : row)),
        });
        ctx.snapshot('外から数量と別の行を変えた');
        ctx.log('getChanges(外から変えた後)', call(ctx, 'getChanges'));
        await ctx.setProps({ trackChanges: false });
        ctx.snapshot('trackChanges を外した');
        await ctx.setProps({ trackChanges: true });
        await edit(ctx, 0, 'qty', '1');
        ctx.snapshot('付け直して変えた');
      },
    });
  });

  it('右クリックの「変更を取り消す」(セル・行・選択範囲)', async () => {
    await expectParity({
      features: ['changeTracking', 'contextMenu'],
      props: props({
        enableContextMenu: true,
        getContextMenuItems: (params: { revertItems?: unknown[] }) => [
          ...(params.revertItems ?? []),
          { kind: 'action', id: 'noop', label: 'ほかの項目', onSelect: () => {} },
        ],
      }),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        await edit(ctx, 1, 'name', 'X');
        await edit(ctx, 1, 'qty', '1');
        await edit(ctx, 2, 'name', 'Y');
        const openMenu = async (row: number, key: string) => {
          await ctx.act(() => {
            const cell = ctx.cell(row, key);
            fireEvent.pointerDown(cell, pointer);
            fireEvent.pointerUp(window, pointer);
            fireEvent.contextMenu(cell, { button: 2, clientX: 20, clientY: 20 });
          });
        };
        const choose = async (label: string) => {
          await ctx.act(() => {
            const item = Array.from(document.querySelectorAll<HTMLElement>('.ssg-menu-item')).find((element) =>
              element.textContent?.includes(label),
            );
            if (!item) {
              throw new Error(`[${ctx.framework}] 項目「${label}」がありません`);
            }
            fireEvent.click(item);
          }, 120);
        };
        await openMenu(1, 'name');
        ctx.snapshot('未保存のセルのメニュー');
        await choose('このセルの変更を取り消す');
        ctx.snapshot('セルを取り消した');
        await openMenu(1, 'name');
        ctx.snapshot('保存済みのセル(行にほかの未保存がある)');
        await choose('この行の変更を取り消す');
        ctx.snapshot('行を取り消した');
        await edit(ctx, 0, 'name', 'Z');
        // 行 1〜3 の品名を選ぶ。
        await click(ctx, 0, 'name');
        await ctx.act(() => {
          const target = ctx.cell(2, 'name');
          fireEvent.pointerDown(target, { ...pointer, shiftKey: true });
          fireEvent.pointerUp(window, pointer);
        });
        await ctx.act(() => {
          fireEvent.contextMenu(ctx.cell(0, 'name'), { button: 2, clientX: 20, clientY: 20 });
        });
        ctx.snapshot('選択範囲の中のメニュー');
        await choose('選択範囲の変更を取り消す');
        ctx.snapshot('選択範囲を取り消した');
      },
    });
  });

  it('親が採らなかった変更は数えない・送った後に元に戻してから保存済みにする・列を外しても控えを残す(別視点のレビュー)', async () => {
    // 親が rows を変えない(onRowsChange で受けても採らない)。
    await expectParity({
      features: ['changeTracking'],
      controlledRows: false,
      props: props({ onRowsChange: () => {} }),
      steps: async (ctx) => {
        await edit(ctx, 1, 'name', 'X');
        ctx.snapshot('採らなかった(印も件数も無い)');
        ctx.log('getChanges(採らなかった)', call(ctx, 'getChanges'));
      },
    });
    await expectParity({
      features: ['changeTracking'],
      props: props(),
      steps: async (ctx) => {
        await edit(ctx, 1, 'qty', '25');
        const sent = call(ctx, 'getChanges');
        await pressInShell(ctx, 'z', { ctrlKey: true });
        ctx.snapshot('送った後に元に戻した');
        await ctx.act(() => {
          call(ctx, 'markChangesSaved', sent);
        });
        ctx.snapshot('送った内容を保存済みにした(画面の値は送った値と違う)');
        ctx.log('getChanges(送った値と違う)', call(ctx, 'getChanges'));
        await edit(ctx, 2, 'name', 'Y');
        await ctx.setProps({ columns: columns.filter((column) => column.key !== 'name') });
        ctx.snapshot('品名の列を外した(点と件数は残る)');
        await ctx.setProps({ columns });
        ctx.snapshot('品名の列を戻した');
        ctx.log('getChanges(列を戻した後)', call(ctx, 'getChanges'));
        // 届いた行を保存済みの値にする(applyRows の asSaved。1.8.0)。品名を直した行 3 はサーバーで数量も変わった。
        await ctx.act(() => {
          call(
            ctx,
            'applyRows',
            makeRows().map((row) => (row.id === 3 ? { ...row, name: 'サーバー', qty: 999 } : row)),
            { asSaved: true },
          );
        });
        ctx.snapshot('届いた行を保存済みにした(直した品名は残り、数量は届いた値)');
        ctx.log('getChanges(asSaved の後)', call(ctx, 'getChanges'));
        await ctx.act(() => {
          call(ctx, 'revertChanges');
        });
        ctx.snapshot('取り消すと届いた値へ戻る');
      },
    });
  });

  it('readOnly の間は右クリックに「変更を取り消す」を出さない', async () => {
    await expectParity({
      features: ['changeTracking', 'contextMenu'],
      props: props({
        enableContextMenu: true,
        getContextMenuItems: (params: { revertItems?: unknown[] }) => [
          ...(params.revertItems ?? []),
          { kind: 'action', id: 'noop', label: 'ほかの項目', onSelect: () => {} },
        ],
      }),
      steps: async (ctx) => {
        await edit(ctx, 1, 'name', 'X');
        await ctx.setProps({ readOnly: true });
        await ctx.act(() => {
          const cell = ctx.cell(1, 'name');
          fireEvent.pointerDown(cell, pointer);
          fireEvent.pointerUp(window, pointer);
          fireEvent.contextMenu(cell, { button: 2, clientX: 20, clientY: 20 });
        });
        ctx.snapshot('readOnly の右クリック(ほかの項目だけ)');
      },
    });
  });

  it('件数を出さないバー・英語の文言', async () => {
    await expectParity({
      features: ['changeTracking'],
      props: props({ showBottomBarCounts: false, localeText: localeTextEn }),
      steps: async (ctx) => {
        await edit(ctx, 1, 'name', 'Bolt');
        await edit(ctx, 2, 'name', '');
        ctx.snapshot('英語(空の値は (empty))');
      },
    });
  });

  it('機能が無い・rowKeyGetter が無いときは印を出さない(警告は devWarnings の比較で見る)', async () => {
    await expectParity({
      allowMissingFeatures: true,
      props: props(),
      steps: async (ctx) => {
        await edit(ctx, 1, 'name', 'X');
        ctx.snapshot('機能なし(印は出ない)');
      },
    });
    await expectParity({
      features: ['changeTracking'],
      props: props({ rowKeyGetter: undefined }),
      steps: async (ctx) => {
        await edit(ctx, 1, 'name', 'X');
        ctx.snapshot('rowKeyGetter なし(印は出ない)');
      },
    });
  });
});