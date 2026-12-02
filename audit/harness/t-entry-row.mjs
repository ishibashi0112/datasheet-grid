// 追加(1.10.0 / 入力行と Excel のキー): newRow・trackChanges={{ rows: true }}・excelShortcuts の実ブラウザでの確かめ。
//   入力行(`?s=basic&n=20&nr=1&tc=rows`):
//   - 印(＊ / ✎・読み上げの名前・aria-rowindex)・空の入力行の文字・件数とエクスポートに入らない。
//   - 打って Enter で行になる(onRowsChange 1 回)・元に戻す / やり直す・下書き(Tab)と Escape で捨てる・ほかの行へ移る /
//     グリッドの外のクリックで行になる・空の入力行の最後の列の Tab でグリッドの外へ。
//   - 下書きが並べ替え・絞り込み・外からの rows の差し替えの後も残る・入力行はいつも最後。
//   - 入力行からの貼り付け(貼った行の数だけ 1 回で)・範囲の選択と全選択は入力行を含まない・focusNewRow()。
//   - createRow は編集を始めたときに 1 回だけ。IME オンのままの打ち始め(Chromium の CDP だけ)・タッチで入力行を押す。
//   - 行の追加と削除の追跡: 足した行の印・バーの「未保存 追加 1 行」・applyRows で消した行・保存済みにする・取り消す。
//   Excel のキー(`?s=basic&n=40&xk=1`): Ctrl+D / Ctrl+R / Ctrl+Enter / Ctrl+; / Shift+Space / Ctrl+Space / Ctrl+X。
//   書いていない表(`?s=basic&n=40`)では 6 つのキーを受けず、切り取りは効く。`excelShortcuts={false}` で切り取りも止まる。
//   Solid 版は SSG_AUDIT_FRAMEWORK=solid HARNESS_BASE=http://127.0.0.1:5179/。スクリーンショットは .out/entry-row-<版>-<ブラウザ>.png。
import { open, check, skip, summary, waitIdle, unexpectedPageErrors, cell, events, clearEvents, pasteText, copyText, SUPPORTS, BROWSER, FRAMEWORK, OUT } from './pw.mjs';

const N = 20;
const rowCountOf = (page) => page.evaluate(() => window.__rows().length);
const rowsChanges = async (page) => (await events(page, 'onRowsChange')).length;
const active = (page) => page.evaluate(() => window.__grid.getActiveCell());
const selection = (page) => page.evaluate(() => window.__grid.getSelection());
// 入力行の様子(左のペインの行の属性と行番号)。
const entryInfo = (page) =>
  page.evaluate(() => {
    const row = document.querySelector('.ssg-body-row[data-ssg-new-row][data-pane="left"]') ?? document.querySelector('.ssg-body-row[data-ssg-new-row]');
    const header = row?.querySelector('.ssg-row-header-cell');
    const panes = [...document.querySelectorAll('.ssg-body-row[data-ssg-new-row]')];
    return {
      count: panes.filter((element) => element.getAttribute('data-pane') === 'center').length,
      state: row?.getAttribute('data-ssg-new-row') ?? null,
      index: row ? Number(row.getAttribute('data-row-index')) : null,
      ariaRowIndex: row?.getAttribute('aria-rowindex') ?? null,
      // 印は aria-hidden、読み上げの名前は見えない文字(E4-08)。
      mark: header?.querySelector('[aria-hidden="true"]')?.textContent?.trim() ?? null,
      label: header?.querySelector('.ssg-visually-hidden')?.textContent ?? null,
      placeholder: document.querySelector('.ssg-new-row-placeholder')?.textContent ?? null,
      placeholderColumn: document.querySelector('.ssg-new-row-placeholder')?.closest('.ssg-body-cell')?.getAttribute('data-ssg-col-key') ?? null,
    };
  });
const focusInGrid = (page) => page.evaluate(() => Boolean(document.activeElement?.closest('.ssg-root')));
const chipText = (page) => page.evaluate(() => document.querySelector('.ssg-bar-chip--unsaved')?.textContent ?? null);
const lastRow = (page) => page.evaluate(() => window.__rows().at(-1));
// 入力行のセルを押して打ち始める(エディタが開く)。
//   セルの上の方を押す: WebKitGTK はスクロール領域の下端から約 18px を重なるスクロールバーの当たり判定にする(BR-4 と同じ。
//   入力行はいつも最後の行なので、表の終わりまでスクロールするとその帯に入る。最後のデータの行も同じ)。
const ENTRY_POINT = { position: { x: 30, y: 8 } };
const typeIntoEntry = async (page, key, text) => {
  const info = await entryInfo(page);
  await cell(page, info.index, key).click(ENTRY_POINT);
  await waitIdle(page, 80);
  await page.keyboard.type(text);
  await waitIdle(page, 80);
};
// 入力行のセルを押す(何も打たない)。
const clickEntry = async (page, key) => {
  const info = await entryInfo(page);
  await cell(page, info.index, key).click(ENTRY_POINT);
  await waitIdle(page, 80);
};

// ════════ 1. 入力行 ════════
{
  const { page, close, pageErrors } = await open('basic', { query: `n=${N}&nr=1&tc=rows`, viewport: { width: 1400, height: 800 } });
  await waitIdle(page, 500);
  await clearEvents(page);

  // ── 印と数えないもの ──
  {
    const info = await entryInfo(page);
    check('入力行: 表の最後に 1 行(空)', info.count === 1 && info.state === 'empty' && info.index === N, info);
    check('入力行: 行番号は「＊」で読み上げの名前は「新しい行」', info.mark === '＊' && info.label === '新しい行', info);
    check('入力行: aria-rowindex は最後のデータ行の次', info.ariaRowIndex === String(N + 2), info.ariaRowIndex);
    check('入力行: 空の入力行の文字は最初の編集できる列だけ', info.placeholder === 'ここに入力して行を追加' && info.placeholderColumn === 'id', info);
    const counts = await page.evaluate(() => ({
      exported: window.__grid.getExportData({ scope: 'view' }).rows.length,
      csvLines: window.__grid.exportCsv().split('\r\n').length,
      chip: [...document.querySelectorAll('.ssg-bar-chip')].map((element) => element.textContent ?? '').find((text) => text.startsWith('行')) ?? null,
    }));
    check('入力行: エクスポートと件数に入らない', counts.exported === N && counts.csvLines === N + 1 && counts.chip?.includes(`${N} / ${N}`), counts);
  }

  // ── createRow は編集を始めたときに 1 回だけ ──
  await page.evaluate(() => {
    window.__created = 0;
    window.__setProps({
      createRow: () => {
        window.__created += 1;
        return { ...window.__makeRows(1, 999)[0], id: 900000 + window.__created, name: '' };
      },
    });
  });
  await waitIdle(page, 150);
  check('createRow: 入力行を描くだけでは呼ばない', (await page.evaluate(() => window.__created)) === 0);
  await clickEntry(page, 'name');
  check('createRow: 入力行を押しただけでは呼ばない', (await page.evaluate(() => window.__created)) === 0);
  await page.keyboard.press('F2');
  await waitIdle(page, 100);
  await page.keyboard.press('Escape');
  await waitIdle(page, 100);
  await page.keyboard.press('F2');
  await waitIdle(page, 100);
  await page.keyboard.press('Escape');
  await waitIdle(page, 100);
  check('createRow: 編集を 2 回始めても 1 回だけ', (await page.evaluate(() => window.__created)) === 1, await page.evaluate(() => window.__created));
  check('createRow: 何も書かずに閉じたら下書きにならない', (await entryInfo(page)).state === 'empty' && (await rowsChanges(page)) === 0);

  // ── 打って Enter で行になる ──
  await typeIntoEntry(page, 'name', 'entry-1');
  check('入力: 打ち始めでエディタが開く', (await page.locator('.ssg-cell-editor').count()) === 1);
  await page.keyboard.press('Enter');
  await waitIdle(page, 250);
  {
    const info = await entryInfo(page);
    const last = await lastRow(page);
    check('Enter: 末尾へ 1 行足す(onRowsChange 1 回)', (await rowCountOf(page)) === N + 1 && last.name === 'entry-1' && (await rowsChanges(page)) === 1, { n: await rowCountOf(page), last: last?.name, calls: await rowsChanges(page) });
    check('Enter: 足した行のキーは createRow の行のキー', last.id === 900001, last.id);
    check('Enter: 次の入力行の同じ列へ', info.index === N + 1 && info.state === 'empty' && JSON.stringify(await active(page)) === JSON.stringify({ row: N + 1, col: 1 }), { info, active: await active(page) });
    check('Enter: フォーカスはグリッドの中', await focusInGrid(page));
  }

  // ── 行の追加の追跡 ──
  {
    const marks = await page.evaluate(() => {
      const header = document.querySelector('.ssg-body-row[data-row-key="900001"] .ssg-row-header-cell');
      const rows = [...document.querySelectorAll('.ssg-body-row[data-row-key="900001"]')];
      const style = header ? getComputedStyle(header, '::after') : null;
      return {
        added: rows.length > 0 && rows.every((element) => element.classList.contains('ssg-body-row--added')),
        headerAdded: header?.classList.contains('ssg-row-header-cell--added') ?? false,
        bar: style ? { width: style.width, bg: style.backgroundColor } : null,
        description: header?.getAttribute('aria-description') ?? null,
        triangles: document.querySelectorAll('.ssg-body-row[data-row-key="900001"] .ssg-unsaved-mark').length,
        changes: window.__grid.getChanges(),
      };
    });
    check('追跡: 足した行に .ssg-body-row--added と行番号の縦の線', marks.added && marks.headerAdded && marks.bar?.width === '3px' && marks.bar.bg !== 'rgba(0, 0, 0, 0)', marks.bar);
    check('追跡: 行番号の読み上げの説明は「追加した行(未保存)」', marks.description === '追加した行(未保存)', marks.description);
    check('追跡: 足した行のセルに三角を付けない', marks.triangles === 0, marks.triangles);
    check('追跡: getChanges() の added に 1 行', marks.changes.addedCount === 1 && marks.changes.added?.[0]?.rowKey === 900001 && marks.changes.cellCount === 0, { added: marks.changes.added?.map((entry) => entry.rowKey), counts: [marks.changes.addedCount, marks.changes.cellCount] });
    check('追跡: バーは「未保存 追加 1 行」', (await chipText(page)) === '未保存 追加 1 行', await chipText(page));
    const notified = (await events(page, 'onChangesChange')).map((event) => event.payload);
    check('追跡: onChangesChange に addedCount', notified.at(-1)?.addedCount === 1 && notified.at(-1)?.removedCount === 0, notified.at(-1));
  }

  // ── 元に戻す / やり直す ──
  await page.keyboard.press('Control+z');
  await waitIdle(page, 250);
  check('元に戻す: 足した行が 1 回で消える', (await rowCountOf(page)) === N && (await entryInfo(page)).index === N && (await chipText(page)) === null, { n: await rowCountOf(page), chip: await chipText(page) });
  await page.keyboard.press('Control+y');
  await waitIdle(page, 250);
  check('やり直す: 足した行が戻り、追加に数える', (await rowCountOf(page)) === N + 1 && (await chipText(page)) === '未保存 追加 1 行', { n: await rowCountOf(page), chip: await chipText(page) });

  // ── 下書きと Escape ──
  await clearEvents(page);
  await typeIntoEntry(page, 'name', 'draft-a');
  await page.keyboard.press('Tab');
  await waitIdle(page, 200);
  {
    const info = await entryInfo(page);
    check('Tab: 下書きになる(✎・読み上げの名前)', info.state === 'draft' && info.mark === '✎' && info.label === '新しい行(下書き)', info);
    check('Tab: 下書きの間は onRowsChange を呼ばない', (await rowsChanges(page)) === 0 && (await rowCountOf(page)) === N + 1);
    check('Tab: 下書きは件数に入らない', (await chipText(page)) === '未保存 追加 1 行', await chipText(page));
  }
  await page.keyboard.press('Escape');
  await waitIdle(page, 200);
  check('Escape: 編集していない入力行で下書きを捨てる', (await entryInfo(page)).state === 'empty' && (await rowsChanges(page)) === 0 && (await rowCountOf(page)) === N + 1);

  // ── ほかの行へ移る・グリッドの外のクリックで行になる ──
  await typeIntoEntry(page, 'name', 'draft-b');
  await page.keyboard.press('Tab');
  await waitIdle(page, 150);
  await cell(page, 2, 'name').click();
  await waitIdle(page, 250);
  check('ほかの行へ移る: 下書きが行になる', (await rowCountOf(page)) === N + 2 && (await lastRow(page)).name === 'draft-b' && (await rowsChanges(page)) === 1, { n: await rowCountOf(page), last: (await lastRow(page))?.name });
  await clearEvents(page);
  await typeIntoEntry(page, 'name', 'draft-c');
  await page.keyboard.press('Tab');
  await waitIdle(page, 150);
  await page.mouse.click(1380, 780);
  await waitIdle(page, 300);
  check('グリッドの外を押す: 下書きが行になる', (await rowCountOf(page)) === N + 3 && (await lastRow(page)).name === 'draft-c' && (await rowsChanges(page)) === 1, { n: await rowCountOf(page), last: (await lastRow(page))?.name });

  // ── 空の入力行の最後の列の Tab でグリッドの外へ ──
  {
    const lastKey = await page.evaluate(() => {
      const cells = [...document.querySelectorAll('.ssg-body-row[data-ssg-new-row] .ssg-body-cell[data-ssg-col-key]')];
      return cells.at(-1)?.getAttribute('data-ssg-col-key') ?? null;
    });
    await page.evaluate(() => {
      if (document.getElementById('after-grid')) return;
      const button = document.createElement('button');
      button.id = 'after-grid';
      button.textContent = 'after';
      document.body.append(button);
    });
    await clickEntry(page, lastKey);
    await page.keyboard.press('Tab');
    await waitIdle(page, 150);
    const where = await page.evaluate(() => ({ inGrid: Boolean(document.activeElement?.closest('.ssg-root')), id: document.activeElement?.id ?? null }));
    check('Tab: 空の入力行の最後の列ではグリッドの外へ(閉じ込めない)', !where.inGrid, { lastKey, ...where });
  }

  // ── 下書きが並べ替え・絞り込み・外からの差し替えの後も残る ──
  await clearEvents(page);
  await typeIntoEntry(page, 'name', 'keep-me');
  await page.keyboard.press('Tab');
  await waitIdle(page, 150);
  await page.evaluate(() => window.__grid.applyState({ sort: [{ columnKey: 'qty', direction: 'desc' }] }));
  await waitIdle(page, 300);
  {
    const info = await entryInfo(page);
    const draftName = await page.evaluate(() => document.querySelector('.ssg-body-row[data-ssg-new-row] .ssg-body-cell[data-ssg-col-key="name"]')?.textContent?.trim());
    const sorted = await page.evaluate(() => window.__grid.getExportData({ scope: 'view' }).rows.length > 0 && window.__grid.getViewRowIndex(1) !== 0);
    check('並べ替え: 入力行は最後のまま・下書きが残る', sorted && info.state === 'draft' && info.index === N + 3 && draftName === 'keep-me', { sorted, info, draftName });
  }
  await page.evaluate(() => window.__grid.applyState({ filters: { globalText: 'item-00001', columnFilters: {} } }));
  await page.waitForFunction(() => window.__grid.getExportData({ scope: 'view' }).rows.length < 15, null, { timeout: 5000 }).catch(() => {});
  await waitIdle(page, 200);
  {
    const info = await entryInfo(page);
    const viewRows = await page.evaluate(() => window.__grid.getExportData({ scope: 'view' }).rows.length);
    check('絞り込み: 入力行は最後のまま・下書きが残る', info.state === 'draft' && viewRows < 15 && info.index === viewRows, { info, viewRows });
  }
  await page.evaluate(() => window.__grid.applyState({ filters: { globalText: '', columnFilters: {} }, sort: [] }));
  await waitIdle(page, 300);
  await page.evaluate(() => window.__setRows([...window.__rows(), { ...window.__makeRows(1, 7)[0], id: 800001, name: 'outside' }]));
  await waitIdle(page, 300);
  {
    const info = await entryInfo(page);
    check('外からの差し替え: 入力行は新しい最後・下書きが残る', info.state === 'draft' && info.index === N + 4 && (await rowsChanges(page)) === 0, { info, calls: await rowsChanges(page) });
    check('外からの差し替え: 外から足した行は追加に数えない', (await page.evaluate(() => window.__grid.getChanges().addedCount)) === 3, await page.evaluate(() => window.__grid.getChanges().addedCount));
  }
  await clickEntry(page, 'name');
  await page.keyboard.press('Escape');
  await waitIdle(page, 150);
  check('下書きを捨てる(後片付け)', (await entryInfo(page)).state === 'empty');

  // ── 入力行からの貼り付け ──
  await clearEvents(page);
  {
    const before = await rowCountOf(page);
    await clickEntry(page, 'name');
    await pasteText(page, 'p-1\np-2\np-3');
    await waitIdle(page, 200);
    const after = await page.evaluate(() => window.__rows().slice(-3).map((row) => row.name));
    check('貼り付け: 貼った行の数だけ 1 回で行になる', (await rowCountOf(page)) === before + 3 && JSON.stringify(after) === JSON.stringify(['p-1', 'p-2', 'p-3']) && (await rowsChanges(page)) === 1, { after, calls: await rowsChanges(page) });
    check('貼り付け: 入力行は空のまま最後', (await entryInfo(page)).state === 'empty' && (await entryInfo(page)).index === before + 3);
    await page.keyboard.press('Control+z');
    await waitIdle(page, 250);
    check('貼り付け: 元に戻す 1 回で 3 行とも消える', (await rowCountOf(page)) === before, await rowCountOf(page));
  }

  // ── 範囲の選択と全選択は入力行を含まない ──
  {
    const count = await rowCountOf(page);
    await cell(page, count - 2, 'name').click(ENTRY_POINT);
    await waitIdle(page, 80);
    for (let i = 0; i < 4; i += 1) await page.keyboard.press('Shift+ArrowDown');
    await waitIdle(page, 120);
    const sel = await selection(page);
    check('範囲の選択: 最後のデータの行まで', sel?.type === 'cell' && sel.range.end.row === count - 1, sel);
    await page.keyboard.press('Control+a');
    await waitIdle(page, 120);
    const all = await selection(page);
    const endRow = all?.type === 'cell' ? all.range.end.row : all?.type === 'row' ? all.endRow : null;
    check('全選択: 入力行を含まない', endRow === count - 1, all);
    await page.keyboard.press('Escape');
    await clickEntry(page, 'name');
    const copied = await copyText(page);
    check('コピー: 入力行のセルからは何も出さない', copied === '', JSON.stringify(copied));
  }

  // ── focusNewRow() ──
  await page.evaluate(() => window.__grid.selectCell(0, 1));
  await page.evaluate(() => document.querySelector('.ssg-scroll-container').scrollTop = 0);
  await page.evaluate(() => document.getElementById('after-grid')?.focus());
  {
    const moved = await page.evaluate(() => window.__grid.focusNewRow());
    await waitIdle(page, 250);
    const info = await entryInfo(page);
    const visible = await page.evaluate(() => {
      const row = document.querySelector('.ssg-body-row[data-ssg-new-row][data-pane="center"]');
      const container = document.querySelector('.ssg-scroll-container');
      if (!row || !container) return false;
      const a = row.getBoundingClientRect();
      const b = container.getBoundingClientRect();
      return a.top >= b.top - 1 && a.bottom <= b.bottom + 1;
    });
    check('focusNewRow: true を返し、入力行の最初の編集できるセルへ', moved === true && JSON.stringify(await active(page)) === JSON.stringify({ row: info.index, col: 0 }), { moved, active: await active(page), index: info.index });
    check('focusNewRow: 見える所へ・フォーカスはグリッド', visible && (await focusInGrid(page)), { visible, focus: await focusInGrid(page) });
  }

  // ── 消した行の追跡・保存済みにする・取り消す ──
  {
    await page.evaluate(() => window.__grid.markChangesSaved());
    await waitIdle(page, 150);
    check('保存済みにする: 印もバーの件数も消える', (await chipText(page)) === null && (await page.locator('.ssg-body-row--added').count()) === 0, await chipText(page));
    await page.evaluate(() => window.__grid.applyRows((rows) => rows.filter((row) => row.id !== 3 && row.id !== 4)));
    await waitIdle(page, 250);
    const changes = await page.evaluate(() => window.__grid.getChanges());
    check('消した行: removed に 2 行(消す前の行)', changes.removedCount === 2 && changes.removed.map((entry) => entry.rowKey).join(',') === '3,4' && changes.removed[0].row.name === 'item-000003', { removed: changes.removed?.map((entry) => entry.rowKey) });
    check('消した行: バーは「未保存 削除 2 行」', (await chipText(page)) === '未保存 削除 2 行', await chipText(page));
    await page.evaluate(() => window.__grid.revertChanges());
    await waitIdle(page, 250);
    const ids = await page.evaluate(() => window.__rows().slice(0, 5).map((row) => row.id));
    check('取り消す: 消した行が元の場所へ戻る', JSON.stringify(ids) === JSON.stringify([1, 2, 3, 4, 5]) && (await chipText(page)) === null, ids);
  }

  // ── IME オンのままの打ち始め(Chromium の CDP だけ) ──
  if (SUPPORTS.cdp) {
    await page.evaluate(() => window.__setProps({ imeDirectInput: true }));
    await waitIdle(page, 200);
    await clickEntry(page, 'name');
    const session = await page.context().newCDPSession(page);
    await session.send('Input.imeSetComposition', { text: 'にゅうりょく', selectionStart: 6, selectionEnd: 6 });
    await waitIdle(page, 80);
    await session.send('Input.insertText', { text: '入力' });
    await waitIdle(page, 250);
    const editor = await page.evaluate(() => {
      const input = document.querySelector('.ssg-cell-editor input, .ssg-cell-editor textarea, input.ssg-cell-editor');
      return input ? input.value : null;
    });
    check('IME: 入力行でも確定した文字でエディタが開く', editor === '入力', editor);
    await page.keyboard.press('Enter');
    await waitIdle(page, 250);
    check('IME: Enter で行になる', (await lastRow(page)).name === '入力', (await lastRow(page))?.name);
    await page.evaluate(() => window.__setProps({ imeDirectInput: false }));
    await waitIdle(page, 150);
  } else {
    skip('IME: 入力行でも確定した文字でエディタが開く', 'CDP が要る');
  }

  // ── 編集中・下書きのままグリッドの外のボタンを押す: ボタンの click の時点で行になっている(別視点のレビュー RB-1 / 実アプリの
  //   点検 E2-01・E2-02・E5-01)。末尾にいたら足した後も末尾に留める(E1-05)──
  {
    await page.evaluate(() => {
      const button = document.getElementById('after-grid');
      window.__clickAdded = [];
      if (button) button.onclick = () => window.__clickAdded.push(window.__grid.getChanges().addedCount ?? null);
    });
    await page.evaluate(() => window.__grid.scrollToBottom());
    await waitIdle(page, 250);
    const before = await rowCountOf(page);
    const addedBefore = await page.evaluate(() => window.__grid.getChanges().addedCount ?? 0);
    await typeIntoEntry(page, 'name', 'editing-out');
    const editing = await page.locator('.ssg-cell-editor').count();
    await page.locator('#after-grid').click();
    await waitIdle(page, 300);
    const clicked = await page.evaluate(() => window.__clickAdded.slice());
    check(
      '編集中に外のボタンを押す: click の時点で行になっている(RB-1 / E2-01)',
      editing === 1 && (await rowCountOf(page)) === before + 1 && (await lastRow(page)).name === 'editing-out' && clicked[0] === addedBefore + 1,
      { editing, n: await rowCountOf(page), before, last: (await lastRow(page))?.name, clicked, addedBefore },
    );
    const entryVisible = () =>
      page.evaluate(() => {
        const row = document.querySelector('.ssg-body-row[data-ssg-new-row][data-pane="center"]');
        const container = document.querySelector('.ssg-scroll-container');
        if (!row || !container) return false;
        const a = row.getBoundingClientRect();
        const b = container.getBoundingClientRect();
        const total = document.querySelector('.ssg-total-row');
        const bottom = total ? Math.min(b.bottom, total.getBoundingClientRect().top) : b.bottom;
        return {
          visible: a.top >= b.top - 1 && a.bottom <= bottom + 1,
          rowTop: Math.round(a.top),
          rowBottom: Math.round(a.bottom),
          bottom: Math.round(bottom),
          scrollTop: Math.round(container.scrollTop),
          max: container.scrollHeight - container.clientHeight,
        };
      });
    const stuck = await entryVisible();
    check('外を押して行にした後: 末尾に留まり、入力行が見えている(E1-05)', stuck.visible, stuck);
    await typeIntoEntry(page, 'name', 'draft-out');
    await page.keyboard.press('Tab');
    await waitIdle(page, 150);
    await page.locator('#after-grid').click();
    await waitIdle(page, 300);
    const clicked2 = await page.evaluate(() => window.__clickAdded.slice());
    check(
      '下書きのまま外のボタンを押す: click の時点で行になっている(E2-02)',
      (await rowCountOf(page)) === before + 2 && (await lastRow(page)).name === 'draft-out' && clicked2[1] === addedBefore + 2,
      { n: await rowCountOf(page), last: (await lastRow(page))?.name, clicked2 },
    );
  }

  check('ページの例外が無い', unexpectedPageErrors(pageErrors).length === 0, unexpectedPageErrors(pageErrors));
  await page.screenshot({ path: `${OUT}entry-row-${FRAMEWORK}-${BROWSER}.png` });
  await close();
}

// ════════ 2. タッチで入力行を押す ════════
{
  const { page, close } = await open('basic', { query: 'n=6&nr=1', viewport: { width: 900, height: 700 } });
  await waitIdle(page, 500);
  const info = await entryInfo(page);
  const box = await cell(page, info.index, 'name').boundingBox();
  await page.evaluate(
    ({ x, y }) => {
      const target = document.elementFromPoint(x, y);
      const base = { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, pointerId: 7, pointerType: 'touch', isPrimary: true, button: 0 };
      target.dispatchEvent(new PointerEvent('pointerdown', { ...base, buttons: 1 }));
      target.dispatchEvent(new PointerEvent('pointerup', { ...base, buttons: 0 }));
      target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, detail: 1 }));
    },
    { x: box.x + box.width / 2, y: box.y + box.height / 2 },
  );
  await waitIdle(page, 200);
  check('タッチ: 入力行のセルを押すとアクティブセル', JSON.stringify(await active(page)) === JSON.stringify({ row: info.index, col: 1 }), await active(page));
  await page.keyboard.type('touch');
  await page.keyboard.press('Enter');
  await waitIdle(page, 250);
  check('タッチ: 押してから打つと行になる', (await lastRow(page)).name === 'touch', (await lastRow(page))?.name);
  await close();
}

// ════════ 3. Excel のキー ════════
const names = (page, from, to) => page.evaluate(({ from, to }) => window.__rows().slice(from, to).map((row) => row.name), { from, to });
{
  const { page, close, pageErrors } = await open('basic', { query: 'n=40&xk=1', viewport: { width: 1400, height: 800 } });
  await waitIdle(page, 500);

  // Ctrl+D(範囲)
  await clearEvents(page);
  await cell(page, 2, 'name').click();
  for (let i = 0; i < 3; i += 1) await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Control+d');
  await waitIdle(page, 200);
  check('Ctrl+D: 範囲の先頭の行を残りへ(onRowsChange 1 回)', JSON.stringify(await names(page, 2, 6)) === JSON.stringify(Array(4).fill('item-000003')) && (await rowsChanges(page)) === 1, await names(page, 2, 6));
  await page.keyboard.press('Control+z');
  await waitIdle(page, 200);
  check('Ctrl+D: 元に戻す 1 回で戻る', JSON.stringify(await names(page, 2, 6)) === JSON.stringify(['item-000003', 'item-000004', 'item-000005', 'item-000006']), await names(page, 2, 6));
  // Ctrl+D(1 行)
  await cell(page, 8, 'name').click();
  await page.keyboard.press('Control+d');
  await waitIdle(page, 200);
  check('Ctrl+D: 1 行なら上の行から', JSON.stringify(await names(page, 7, 9)) === JSON.stringify(['item-000008', 'item-000008']), await names(page, 7, 9));
  // Ctrl+R(数量 → 単価)
  await clearEvents(page);
  await cell(page, 10, 'qty').click();
  await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Control+r');
  await waitIdle(page, 200);
  {
    const rows = await page.evaluate(() => window.__rows().slice(10, 12).map((row) => [row.qty, row.price]));
    // 単価の列はエディタの型を書いていない(文字の列)ので、数量の表示の文字を単価の列のパーサで読む = 文字(貼り付けと同じ)。
    check('Ctrl+R: 左端の列を残りの列へ(書く先の列のパーサで読む・1 回)', rows.every(([qty, price]) => String(qty ?? '') === String(price ?? '')) && (await rowsChanges(page)) === 1, rows);
  }
  // Ctrl+;
  {
    const today = await page.evaluate(() => {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    });
    await cell(page, 12, 'date').click();
    await page.keyboard.press('Control+;');
    await waitIdle(page, 200);
    check('Ctrl+;: 今日の日付(YYYY-MM-DD)', (await page.evaluate(() => window.__rows()[12].date)) === today, await page.evaluate(() => window.__rows()[12].date));
    await clearEvents(page);
    await cell(page, 12, 'qty').click();
    await page.keyboard.press('Control+;');
    await waitIdle(page, 200);
    check('Ctrl+;: 数値の列には書かない', (await rowsChanges(page)) === 0);
  }
  // Shift+Space / Ctrl+Space
  await cell(page, 14, 'note').click();
  await page.keyboard.press('Shift+Space');
  await waitIdle(page, 120);
  {
    const sel = await selection(page);
    check('Shift+Space: 行ごと選ぶ', sel?.type === 'row' && sel.startRow === 14 && sel.endRow === 14, sel);
  }
  await cell(page, 14, 'note').click();
  await page.keyboard.press('Control+Space');
  await waitIdle(page, 120);
  {
    const sel = await selection(page);
    const noteCol = await page.evaluate(() => window.__grid.getColIndex('note'));
    check('Ctrl+Space: 列ごと選ぶ', sel?.type === 'col' && sel.startCol === noteCol && sel.endCol === noteCol, sel);
  }
  // Ctrl+Enter
  await clearEvents(page);
  await cell(page, 16, 'name').click();
  for (let i = 0; i < 3; i += 1) await page.keyboard.press('Shift+ArrowDown');
  const activeBefore = await active(page);
  await page.keyboard.type('bulk');
  await waitIdle(page, 100);
  await page.keyboard.press('Control+Enter');
  await waitIdle(page, 250);
  check('Ctrl+Enter: 範囲のすべてのセルへ同じ値(1 回)', JSON.stringify(await names(page, 16, 20)) === JSON.stringify(Array(4).fill('bulk')) && (await rowsChanges(page)) === 1, await names(page, 16, 20));
  check('Ctrl+Enter: アクティブセルは動かず選択は残る', JSON.stringify(await active(page)) === JSON.stringify(activeBefore) && (await selection(page))?.range?.start?.row === 16 && (await selection(page))?.range?.end?.row === 19, { before: activeBefore, active: await active(page), sel: await selection(page) });
  // Ctrl+X → 貼り付けで元を空にする
  await clearEvents(page);
  await cell(page, 22, 'name').click();
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Control+x');
  await waitIdle(page, 200);
  check('Ctrl+X: 値はまだ変えない・点線', JSON.stringify(await names(page, 22, 24)) === JSON.stringify(['item-000023', 'item-000024']) && (await page.locator('[data-ssg-copy-range]').count()) > 0 && (await rowsChanges(page)) === 0, { names: await names(page, 22, 24), outline: await page.locator('[data-ssg-copy-range]').count() });
  await cell(page, 30, 'name').click();
  await pasteText(page, 'item-000023\nitem-000024');
  await waitIdle(page, 250);
  check('Ctrl+X: 同じ文字を貼ると元を空にする(1 回)', JSON.stringify(await names(page, 22, 24)) === JSON.stringify(['', '']) && JSON.stringify(await names(page, 30, 32)) === JSON.stringify(['item-000023', 'item-000024']) && (await rowsChanges(page)) === 1, { from: await names(page, 22, 24), to: await names(page, 30, 32) });
  await page.keyboard.press('Control+z');
  await waitIdle(page, 250);
  check('Ctrl+X: 元に戻す 1 回で両方戻る', JSON.stringify(await names(page, 22, 24)) === JSON.stringify(['item-000023', 'item-000024']) && JSON.stringify(await names(page, 30, 32)) === JSON.stringify(['item-000031', 'item-000032']), { from: await names(page, 22, 24), to: await names(page, 30, 32) });
  // 切り取った後に元を変えたらふつうの貼り付け
  await cell(page, 24, 'name').click();
  await page.keyboard.press('Control+x');
  await waitIdle(page, 150);
  await page.evaluate(() => window.__grid.applyRows((rows) => rows.map((row, index) => (index === 24 ? { ...row, name: 'changed' } : row))));
  await waitIdle(page, 200);
  await cell(page, 34, 'name').click();
  await pasteText(page, 'item-000025');
  await waitIdle(page, 250);
  check('Ctrl+X: 間に元の値が変わっていたら消さない', (await page.evaluate(() => window.__rows()[24].name)) === 'changed' && (await page.evaluate(() => window.__rows()[34].name)) === 'item-000025', await page.evaluate(() => [window.__rows()[24].name, window.__rows()[34].name]));
  check('Excel のキー: ページの例外が無い', unexpectedPageErrors(pageErrors).length === 0, unexpectedPageErrors(pageErrors));
  await close();
}

// ════════ 4. 書いていない表と excelShortcuts={false} ════════
{
  const { page, close } = await open('basic', { query: 'n=40', viewport: { width: 1400, height: 800 } });
  await waitIdle(page, 500);
  await page.evaluate(() => {
    window.__prevented = [];
    window.addEventListener('keydown', (event) => window.__prevented.push(`${event.key}:${event.defaultPrevented}`));
  });
  await clearEvents(page);
  await cell(page, 2, 'name').click();
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Control+d');
  await page.keyboard.press('Control+r');
  await waitIdle(page, 200);
  {
    const prevented = await page.evaluate(() => window.__prevented.filter((entry) => entry.startsWith('d:') || entry.startsWith('r:')));
    check('書いていない表: Ctrl+D / Ctrl+R を受けない(ブラウザの既定のまま)', (await rowsChanges(page)) === 0 && prevented.every((entry) => entry.endsWith(':false')), prevented);
  }
  await page.keyboard.press('Control+x');
  await waitIdle(page, 150);
  await cell(page, 10, 'name').click();
  await pasteText(page, 'item-000003\nitem-000004');
  await waitIdle(page, 250);
  check('書いていない表: 切り取りは効く', JSON.stringify(await names(page, 2, 4)) === JSON.stringify(['', '']), await names(page, 2, 4));
  await page.evaluate(() => window.__setProps({ excelShortcuts: false }));
  await waitIdle(page, 200);
  await cell(page, 20, 'name').click();
  await page.keyboard.press('Control+x');
  await waitIdle(page, 150);
  await cell(page, 26, 'name').click();
  await pasteText(page, 'item-000021');
  await waitIdle(page, 250);
  check('excelShortcuts={false}: 切り取りも止まる(元は消えない)', (await page.evaluate(() => window.__rows()[20].name)) === 'item-000021', await page.evaluate(() => window.__rows()[20].name));
  await close();
}

summary();
