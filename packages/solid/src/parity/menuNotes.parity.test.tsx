// 右クリックの標準の項目(1.18.0 / enableContextMenu="standard"・params.defaultItems・getContextMenuItems の名前)と、画面で書ける
//   メモ(cellNotes / onCellNotesChange / Shift+F2 / openCellNote / getExportData の notes)を React 版と Solid 版で比べる。React 版の
//   結合テストは packages/react/src/SpreadsheetGrid.menuNotes.integration.test.tsx(実ブラウザは audit/harness/t-menu-notes.mjs)。
//   メニューの項目とキーの表示・行の挿入と削除と元に戻す・内容を消す・この値で絞り込む・並べ替え・読み取り専用の表・行番号の
//   右クリック・名前を返す getContextMenuItems・メモの印とツールチップ・メモの画面(Shift+F2・保存・取り消し・削除・見るだけ)・
//   右クリックのメモの項目・ハンドルの openCellNote・エクスポートの notes・機能の無い構成を見る。
import { afterAll, beforeAll, describe, it } from 'vitest';
import { fireEvent } from '@solidjs/testing-library';
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid-core/testing';
import { expectParity, type ParityContext } from './harness';

type Row = { id: number; name: string; qty: number };
type Note = { rowKey: number; columnKey: string; text: string; readOnly?: boolean };

const rows: Row[] = [
  { id: 1, name: 'alpha', qty: 10 },
  { id: 2, name: 'beta', qty: 20 },
  { id: 3, name: 'gamma', qty: 30 },
  { id: 4, name: 'beta', qty: 40 },
];
const columns = [
  { key: 'name', title: '名前', width: 140, filterType: 'text', editor: { type: 'text' } },
  { key: 'qty', title: '数量', width: 100, filterType: 'number', editor: { type: 'number' } },
];

let clipboardText = '';
beforeAll(async () => {
  installJsdomLayoutStubs({ width: 800, height: 400 });
  Object.defineProperty(navigator, 'clipboard', {
    value: {
      writeText: async (text: string) => {
        clipboardText = text;
      },
      readText: async () => clipboardText,
    },
    configurable: true,
  });
  const reactLite = (await import(/* @vite-ignore */ new URL('../../../react/src/lite.ts', import.meta.url).pathname)) as {
    preloadGridPopups: () => Promise<void>;
  };
  await reactLite.preloadGridPopups();
  const solidLite = (await import('../index')) as { preloadGridPopups: () => Promise<void> };
  await solidLite.preloadGridPopups();
});
afterAll(() => {
  Reflect.deleteProperty(navigator, 'clipboard');
});

const pointer = { button: 0, pointerId: 1, isPrimary: true, pointerType: 'mouse' };
const call = (ctx: ParityContext, name: string, ...args: unknown[]) =>
  (ctx.handle()[name] as unknown as (...a: unknown[]) => unknown)(...args);
const menuItems = () => Array.from(document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'));
const menuLabels = () =>
  menuItems().map((item) => {
    const label = item.querySelector('.ssg-menu-label')?.textContent ?? '';
    const shortcut = item.querySelector('.ssg-menu-shortcut')?.textContent;
    return `${label}${shortcut ? ` [${shortcut}]` : ''}${item.disabled ? ' (押せない)' : ''}`;
  });
const menuItem = (ctx: ParityContext, label: string) => {
  const item = menuItems().find((element) => element.querySelector('.ssg-menu-label')?.textContent === label);
  if (!item) {
    throw new Error(`[${ctx.framework}] 項目「${label}」がありません: ${menuLabels().join(' / ')}`);
  }
  return item;
};
const select = (ctx: ParityContext, row: number, key: string) =>
  ctx.act(() => {
    fireEvent.pointerDown(ctx.cell(row, key), pointer);
    fireEvent.pointerUp(window, pointer);
  });
const rightClick = (ctx: ParityContext, target: Element) =>
  ctx.act(() => {
    ctx.log('標準のメニューを止めたか', !fireEvent.contextMenu(target, { button: 2, clientX: 210, clientY: 130 }));
  });
const pick = (ctx: ParityContext, label: string, waitMs?: number) =>
  ctx.act(() => {
    fireEvent.click(menuItem(ctx, label));
  }, waitMs);
const editorInput = (ctx: ParityContext) => {
  const input = document.querySelector<HTMLTextAreaElement>('.ssg-note-editor-input');
  if (!input) {
    throw new Error(`[${ctx.framework}] メモの画面がありません`);
  }
  return input;
};
const rowsOf = (ctx: ParityContext) => (ctx.rows() as Row[]).map((row) => `${row.id}:${row.name}:${row.qty}`).join(' ');

describe('右クリックの標準の項目(standardContextMenu)', () => {
  it('項目とキーの表示・行の挿入と削除・元に戻す・内容を消す・この値で絞り込む・並べ替え・読み取り専用・行番号', async () => {
    let nextId = 100;
    await expectParity({
      features: ['contextMenu', 'standardContextMenu', 'filtering'],
      watch: ['onContextMenuOpen', 'onFiltersChange', 'onSortChange'],
      props: () => ({
        rows,
        columns,
        rowKeyGetter: (row: Row) => row.id,
        rowHeight: 30,
        height: 320,
        enableContextMenu: 'standard',
        createRow: () => ({ id: nextId++, name: '', qty: 0 }),
      }),
      steps: async (ctx) => {
        nextId = 100;
        await select(ctx, 1, 'name');
        await rightClick(ctx, ctx.cell(1, 'name'));
        ctx.log('セルの項目', menuLabels());
        ctx.snapshot('セルの右クリック');
        // 下に行を挿入(1 行。足した行へアクティブセル)。
        await pick(ctx, '下に行を挿入');
        ctx.log('下に挿入', rowsOf(ctx));
        ctx.snapshot('下に挿入した後');
        // 元に戻すで 1 回で戻る。
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'z', ctrlKey: true });
        });
        ctx.log('元に戻す', rowsOf(ctx));
        // 2 行を選んで削除(項目の名前に行の数)。
        await ctx.act(() => {
          call(ctx, 'selectRange', { start: { row: 1, col: 0 }, end: { row: 2, col: 1 } });
        });
        await rightClick(ctx, ctx.cell(2, 'qty'));
        ctx.log('範囲の項目', menuLabels());
        await pick(ctx, '2 行を削除');
        ctx.log('2 行を削除', rowsOf(ctx));
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'z', ctrlKey: true });
        });
        ctx.log('元に戻す(削除)', rowsOf(ctx));
        // 選択の外のセルの右クリックは選択を動かさず、そのセルが対象(内容を消す)。
        await ctx.act(() => {
          call(ctx, 'selectRange', { start: { row: 0, col: 0 }, end: { row: 1, col: 0 } });
        });
        await rightClick(ctx, ctx.cell(3, 'qty'));
        await pick(ctx, '内容を消す');
        ctx.log('外のセルの内容を消す', rowsOf(ctx));
        ctx.snapshot('外のセルの内容を消した(選択はそのまま)');
        // この値で絞り込む(その列の条件を置き換える)。
        await rightClick(ctx, ctx.cell(1, 'name'));
        await pick(ctx, '“beta” で絞り込む');
        ctx.log('この値で絞り込む', (call(ctx, 'getRowCounts') as { shown: number }).shown);
        ctx.snapshot('この値で絞り込んだ');
        await ctx.act(() => {
          call(ctx, 'applyState', { filters: { columnFilters: {} } });
        });
        // 並べ替え(降順)。
        await rightClick(ctx, ctx.cell(0, 'qty'));
        await pick(ctx, '降順で並び替え');
        ctx.log('降順', rowsOf(ctx));
        ctx.snapshot('降順で並べ替えた');
        // 行番号の右クリック。
        const rowHeader = ctx.container.querySelector<HTMLElement>('[data-row-index="1"] .ssg-row-header-cell');
        if (!rowHeader) {
          throw new Error(`[${ctx.framework}] 行番号がありません`);
        }
        await rightClick(ctx, rowHeader);
        ctx.log('行番号の項目', menuLabels());
        await ctx.act(() => {
          fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
        });
        // 読み取り専用の表では書く項目を押せない形(コピーだけ)。
        await ctx.setProps({ readOnly: true });
        await rightClick(ctx, ctx.cell(1, 'name'));
        ctx.log('読み取り専用の項目', menuLabels());
        ctx.snapshot('読み取り専用の表のメニュー');
      },
    });
  }, 30_000);

  it('コピーと貼り付け・名前を返す getContextMenuItems・defaultItems', async () => {
    await expectParity({
      features: ['contextMenu', 'standardContextMenu'],
      watch: ['getContextMenuItems'],
      props: () => ({
        rows,
        // この値で絞り込むの無い表(列フィルターの無い列)。
        columns: columns.map((column) => ({ ...column, filterType: undefined })),
        rowKeyGetter: (row: Row) => row.id,
        rowHeight: 30,
        height: 320,
        enableContextMenu: true,
        getContextMenuItems: (params: { defaultItems?: string[] }) => [
          'copy',
          'paste',
          'separator',
          { id: 'mine', label: `自分の項目(既定 ${(params.defaultItems ?? []).length} 個)`, onSelect: () => {} },
        ],
      }),
      steps: async (ctx) => {
        clipboardText = '';
        await select(ctx, 0, 'name');
        await rightClick(ctx, ctx.cell(0, 'name'));
        ctx.log('名前を返した項目', menuLabels());
        ctx.snapshot('名前を返した項目');
        await pick(ctx, 'コピー', 60);
        ctx.log('コピーした文字', clipboardText);
        await select(ctx, 2, 'name');
        await rightClick(ctx, ctx.cell(2, 'name'));
        await pick(ctx, '貼り付け', 60);
        ctx.log('貼り付けた後', rowsOf(ctx));
      },
    });
  }, 30_000);
});

describe('画面で書けるメモ(cellNotes)', () => {
  it('印とツールチップ・Shift+F2・保存・取り消し・右クリックの追加 / 編集 / 削除・openCellNote・エクスポート', async () => {
    let pending: Note[] | null = null;
    const onCellNotesChange = (next: Note[]) => {
      pending = next;
    };
    await expectParity({
      features: ['contextMenu', 'standardContextMenu', 'cellNotes', 'export'],
      watch: ['onCellNotesChange'],
      props: () => ({
        rows,
        columns,
        rowKeyGetter: (row: Row) => row.id,
        rowHeight: 30,
        height: 320,
        enableContextMenu: 'standard',
        cellNotes: [
          { rowKey: 1, columnKey: 'name', text: '確認中' },
          { rowKey: 3, columnKey: 'qty', text: '数え直す', readOnly: true },
        ],
        onCellNotesChange,
      }),
      steps: async (ctx) => {
        // 書いたメモを表へ戻します(setProps は watch の通知を渡した値で包み直すので、onCellNotesChange も一緒に渡す)。
        const applyPending = async () => {
          if (pending !== null) {
            const next = pending;
            pending = null;
            await ctx.setProps({ cellNotes: next, onCellNotesChange });
          }
        };
        ctx.snapshot('はじめ(メモの印)');
        // Shift+F2 でアクティブセルのメモの画面。
        await select(ctx, 1, 'name');
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'F2', shiftKey: true });
        }, 60);
        ctx.snapshot('Shift+F2 で開いた(メモなし)');
        await ctx.act(() => {
          fireEvent.input(editorInput(ctx), { target: { value: '新しいメモ' } });
          fireEvent.keyDown(editorInput(ctx), { key: 'Enter', ctrlKey: true });
        }, 60);
        await applyPending();
        ctx.snapshot('Ctrl+Enter で保存した');
        // Esc は書かずに閉じる。
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'F2', shiftKey: true });
        }, 60);
        await ctx.act(() => {
          fireEvent.input(editorInput(ctx), { target: { value: '書きかけ' } });
          fireEvent.keyDown(editorInput(ctx), { key: 'Escape' });
        }, 60);
        await applyPending();
        ctx.snapshot('Esc で閉じた');
        // 右クリックの「メモを編集」と「メモを削除」。
        await rightClick(ctx, ctx.cell(0, 'name'));
        ctx.log('メモのあるセルの項目', menuLabels());
        await pick(ctx, 'メモを削除');
        await applyPending();
        ctx.log('削除した後の印', ctx.cell(0, 'name').className);
        await rightClick(ctx, ctx.cell(0, 'qty'));
        await pick(ctx, 'メモを追加', 60);
        ctx.snapshot('右クリックで追加を開いた');
        await ctx.act(() => {
          fireEvent.input(editorInput(ctx), { target: { value: '右クリックで書いた' } });
          fireEvent.click(document.querySelector<HTMLButtonElement>('.ssg-note-editor .ssg-filter-btn-primary') as HTMLButtonElement);
        }, 60);
        await applyPending();
        // 読み取り専用のメモは見るだけ。
        await ctx.act(() => {
          ctx.log('openCellNote', call(ctx, 'openCellNote', 2, 1));
        }, 60);
        ctx.snapshot('読み取り専用のメモ');
        await ctx.act(() => {
          fireEvent.keyDown(editorInput(ctx), { key: 'Escape' });
        }, 60);
        // エクスポートの notes。
        ctx.log('エクスポートの notes', (call(ctx, 'getExportData', { includeNotes: true }) as { notes?: unknown }).notes);
      },
    });
  }, 30_000);

  it('見るだけの表(onCellNotesChange なし): メモの無いセルでは開かない・メモのあるセルは読み取り専用', async () => {
    await expectParity({
      features: ['contextMenu', 'standardContextMenu', 'cellNotes'],
      props: () => ({
        rows,
        columns,
        rowKeyGetter: (row: Row) => row.id,
        rowHeight: 30,
        height: 320,
        enableContextMenu: 'standard',
        cellNotes: [{ rowKey: 1, columnKey: 'name', text: '確認中' }],
      }),
      steps: async (ctx) => {
        await ctx.act(() => {
          ctx.log('メモの無いセルで openCellNote', call(ctx, 'openCellNote', 3, 0));
        }, 60);
        await rightClick(ctx, ctx.cell(3, 'name'));
        ctx.log('メモの無いセルの項目', menuLabels());
        await ctx.act(() => {
          fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
        });
        await rightClick(ctx, ctx.cell(0, 'name'));
        ctx.log('メモのあるセルの項目', menuLabels());
        await pick(ctx, 'メモを見る', 60);
        ctx.snapshot('見るだけのメモ');
      },
    });
  }, 30_000);

  it('機能の無い構成: cellNotes を渡しても印は出ない・standard でも標準の項目は出ない', async () => {
    await expectParity({
      features: ['contextMenu'],
      allowMissingFeatures: ['cellNotes', 'standardContextMenu'],
      props: () => ({
        rows,
        columns,
        rowKeyGetter: (row: Row) => row.id,
        rowHeight: 30,
        height: 320,
        enableContextMenu: 'standard',
        cellNotes: [{ rowKey: 1, columnKey: 'name', text: '確認中' }],
        onCellNotesChange: () => {},
      }),
      steps: async (ctx) => {
        ctx.snapshot('はじめ');
        await rightClick(ctx, ctx.cell(0, 'name'));
        ctx.log('項目', menuLabels());
        await ctx.act(() => {
          ctx.log('openCellNote', call(ctx, 'openCellNote', 0, 0));
        });
      },
    });
  }, 30_000);
});