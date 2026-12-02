// 新しいエディタ: 複数選択(作業台帳のタグ。値はコード、名前は日本語、clipboard: 'label')
const { start, BASE } = require('./v2common.cjs');

(async () => {
  const h = await start('v2b');
  const { page, step, shot, key, type, typeJa, settle, cell, changes, editorInfo, rowValue, rowsValue, clip, setClip, dragFill, snapshot } = h;
  await page.goto(`${BASE}/#v2-orders`);
  await page.waitForSelector('.ssg-body-cell');
  await settle(700);
  const options = () =>
    page.locator('[role="listbox"] [role="option"]').evaluateAll((os) => os.map((o) => `${o.innerText.replace(/\s+/g, ' ').trim()}${o.getAttribute('aria-selected') === 'true' ? '[x]' : ''}`));

  await step('ms:open-and-enter-unchanged', async () => {
    const before = await rowValue(1, 'tags');
    await cell(1, 'tags').click();
    await key('Enter');
    await settle(400);
    const info = await editorInfo();
    const opts = await options();
    const aria = await page.evaluate(() => [...document.querySelectorAll('[role="combobox"],[role="listbox"]')].map((e) => ({ role: e.getAttribute('role'), label: e.getAttribute('aria-label'), ms: e.getAttribute('aria-multiselectable'), ad: e.getAttribute('aria-activedescendant'), expanded: e.getAttribute('aria-expanded') })));
    await shot('ms-open');
    await key('Enter');
    await settle();
    return { before, info, opts, aria, after: await rowValue(1, 'tags') };
  });
  await step('ms:arrow-space-enter', async () => {
    await cell(2, 'tags').click();
    await key('Enter');
    await settle(300);
    await key('ArrowDown');
    await key(' ');
    await settle(100);
    const mid = await options();
    await key('Enter');
    await settle();
    return { mid, value: await rowValue(2, 'tags'), text: await cell(2, 'tags').innerText() };
  });
  await step('ms:mouse-toggle-then-blur-commit', async () => {
    await cell(3, 'tags').dblclick();
    await settle(300);
    await page.locator('[role="listbox"] [role="option"]').filter({ hasText: '緊急' }).click();
    await page.locator('[role="listbox"] [role="option"]').filter({ hasText: '夜間' }).click();
    await settle(100);
    const open = (await editorInfo()).open;
    const mid = await options();
    await shot('ms-mouse');
    await cell(3, 'title').click();
    await settle(300);
    return { openAfterClicks: open, mid, value: await rowValue(3, 'tags') };
  });
  await step('ms:backspace-escape', async () => {
    const before = await rowValue(4, 'tags');
    await cell(4, 'tags').click();
    await key('Enter');
    await settle(300);
    await key('Backspace');
    const mid = await options();
    await key('Escape');
    await settle();
    return { before, mid, after: await rowValue(4, 'tags') };
  });
  await step('ms:chip-x', async () => {
    await cell(6, 'tags').dblclick();
    await settle(300);
    const xs = await page.locator('.ssg-cell-editor button, [class*="multi-select"] button').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label') || b.innerText));
    await page.locator('.ssg-cell-editor button, [class*="multi-select"] button').first().click();
    await settle(150);
    const mid = await options();
    await key('Enter');
    await settle();
    return { xs, mid, value: await rowValue(6, 'tags') };
  });
  await step('ms:add-then-remove-back (order differs from stored)', async () => {
    const original = await rowValue(1, 'tags');
    await cell(1, 'tags').click();
    await key('Enter');
    await settle(300);
    await key('ArrowDown'); // 1 つ目へ
    await key(' ');
    await key('Enter');
    await settle();
    const v1 = await rowValue(1, 'tags');
    const c1 = (await changes()).rows.find((r) => r.rowKey === 1)?.columnKeys;
    await cell(1, 'tags').click();
    await key('Enter');
    await settle(300);
    await key('ArrowDown');
    await key(' ');
    await key('Enter');
    await settle();
    const v2 = await rowValue(1, 'tags');
    const c2 = (await changes()).rows.find((r) => r.rowKey === 1)?.columnKeys ?? null;
    const cls = await cell(1, 'tags').getAttribute('class');
    return { original, v1, c1, v2, c2, cls };
  });
  await step('ms:copy', async () => {
    await cell(1, 'tags').click();
    await page.keyboard.down('Shift');
    await cell(3, 'tags').click();
    await page.keyboard.up('Shift');
    await key('Control+c');
    await settle();
    return { clip: await clip() };
  });
  await step('ms:paste-variants', async () => {
    await setClip('緊急,屋外\n屋外、謎のタグ\nurgent、night\n\n 高所 ， 夜間 ');
    await cell(7, 'tags').click();
    await key('Control+v');
    await settle(400);
    const vals = await rowsValue([7, 8, 9, 10, 11], 'tags');
    const texts = [];
    for (const id of [7, 8, 9, 10, 11]) texts.push(await cell(id, 'tags').innerText());
    await shot('ms-paste');
    return { vals, texts };
  });
  await step('ms:fill-handle-copy-and-edit-one', async () => {
    await cell(12, 'tags').click();
    await key('Enter');
    await settle(300);
    await key('ArrowDown');
    await key(' ');
    await key('ArrowDown');
    await key(' ');
    await key('Enter');
    await settle();
    await cell(12, 'tags').click();
    await dragFill(cell(16, 'tags'));
    const filled = await rowsValue([12, 13, 14, 15, 16], 'tags');
    const shared = await page.evaluate(() => {
      const rs = [12, 13, 14, 15, 16].map((id) => window.__rows.find((r) => r.id === id).tags);
      return rs.map((a, i) => rs.findIndex((b) => b === a) !== i);
    });
    // 1 行だけ直す
    await cell(14, 'tags').click();
    await key('Enter');
    await settle(300);
    await key('End');
    await key(' ');
    await key('Enter');
    await settle();
    const after = await rowsValue([12, 13, 14, 15, 16], 'tags');
    return { filled, shared, after };
  });
  await step('ms:ctrl-d', async () => {
    await cell(17, 'tags').click();
    await page.keyboard.down('Shift');
    await cell(20, 'tags').click();
    await page.keyboard.up('Shift');
    await key('Control+d');
    await settle(300);
    const vals = await rowsValue([17, 18, 19, 20], 'tags');
    const shared = await page.evaluate(() => {
      const rs = [17, 18, 19, 20].map((id) => window.__rows.find((r) => r.id === id).tags);
      return rs.map((a, i) => rs.findIndex((b) => b === a) !== i);
    });
    // 1 行だけ直す
    await cell(19, 'tags').click();
    await key('Delete');
    await settle();
    return { vals, shared, after: await rowsValue([17, 18, 19, 20], 'tags') };
  });
  await step('ms:ctrl-enter-bulk', async () => {
    await cell(21, 'tags').click();
    await page.keyboard.down('Shift');
    await cell(23, 'tags').click();
    await page.keyboard.up('Shift');
    await key('F2');
    await settle(300);
    await key('ArrowDown');
    await key(' ');
    await key('Control+Enter');
    await settle(300);
    const vals = await rowsValue([21, 22, 23], 'tags');
    const shared = await page.evaluate(() => {
      const rs = [21, 22, 23].map((id) => window.__rows.find((r) => r.id === id).tags);
      return rs.map((a, i) => rs.findIndex((b) => b === a) !== i);
    });
    return { vals, shared };
  });
  await step('ms:undo-redo', async () => {
    const before = await rowsValue([21, 22, 23], 'tags');
    await key('Control+z');
    await settle(300);
    const undone = await rowsValue([21, 22, 23], 'tags');
    await key('Control+y');
    await settle(300);
    return { before, undone, redone: await rowsValue([21, 22, 23], 'tags') };
  });
  await step('ms:find', async () => {
    await cell(1, 'title').click();
    await key('Control+f');
    await settle(200);
    await typeJa('屋外');
    await settle(800);
    const marks = await page.locator('mark.ssg-find-mark').count();
    const inChips = await page.locator('.ssg-multi-select-chip mark.ssg-find-mark').count();
    const bar = await page.locator('.ssg-find-bar').innerText().catch(() => '');
    await shot('ms-find');
    await key('Escape');
    await settle(300);
    return { marks, inChips, bar: bar.replace(/\s+/g, ' ') };
  });
  await step('ms:global-filter', async () => {
    const res = {};
    for (const q of ['屋外', 'outdoor', '屋外、夜間', 'night']) {
      await page.locator('input[placeholder="グローバルフィルター"]').fill(q);
      await settle(700);
      res[q] = (await page.locator('.ssg-bar').first().innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 40);
    }
    await page.locator('input[placeholder="グローバルフィルター"]').fill('');
    await settle(600);
    return res;
  });
  await step('ms:column-filter-set', async () => {
    await cell(1, 'tags').click();
    await key('Alt+ArrowDown');
    await settle(300);
    await page.locator('[role="menuitem"]').filter({ hasText: 'フィルター' }).first().click();
    await settle(800);
    const pop = page.locator('.ssg-filter-popover, [class*="filter-popover"]').first();
    const text = (await pop.innerText()).replace(/\s+/g, ' ');
    await shot('ms-filter');
    // (すべて選択)を外して「夜間」だけ
    await pop.getByText('（すべて選択）').click();
    await pop.getByText('夜間', { exact: true }).click();
    await settle(600);
    const bar = (await page.locator('.ssg-bar').first().innerText()).replace(/\s+/g, ' ');
    await key('Escape');
    await settle(300);
    const ids = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"]:not(.ssg-pinned-row)')].slice(0, 8).map((r) => r.getAttribute('data-row-key')));
    const vals = await page.evaluate((ids) => ids.map((id) => window.__rows.find((r) => String(r.id) === id)?.tags), ids);
    await page.evaluate(() => window.__grid.applyState({ columnFilters: {} }));
    await settle(400);
    return { text, bar, vals };
  });
  await step('ms:sort-by-tags', async () => {
    await cell(1, 'tags').click();
    await key('Alt+ArrowDown');
    await settle(300);
    await page.locator('[role="menuitemradio"], [role="menuitem"]').filter({ hasText: '昇順' }).first().click();
    await settle(600);
    const ids = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"]:not(.ssg-pinned-row)')].map((r) => r.getAttribute('data-row-key')));
    const vals = await page.evaluate((ids) => ids.map((id) => JSON.stringify(window.__rows.find((r) => String(r.id) === id)?.tags)), ids);
    // 全件で同じ中身・違う並びの行が離れていないか
    const all = await page.evaluate(() => {
      const st = window.__grid.getState();
      return st.sort;
    });
    await page.evaluate(() => window.__grid.applyState({ sort: [] }));
    await settle(400);
    return { sort: all, firstRows: vals.slice(0, 14) };
  });
  await step('ms:tooltip', async () => {
    // 3 つ以上のタグの行を探す
    const id = await page.evaluate(() => window.__rows.find((r) => r.tags.length >= 3)?.id ?? null);
    if (id == null) return 'no row';
    await page.evaluate((id) => window.__grid.scrollToRow?.(window.__grid.getViewRowIndex(id)), id);
    await settle(400);
    await cell(id, 'tags').hover();
    await settle(900);
    const tip = await page.locator('[role="tooltip"]').allInnerTexts();
    await shot('ms-tooltip');
    return { id, tags: await rowValue(id, 'tags'), tip };
  });
  await step('ms:csv-export', async () => {
    await page.getByTestId('csv').click();
    await page.getByTestId('export').click();
    return null;
  });
  await step('ms:changes-and-save', async () => {
    const c = await changes();
    await page.getByTestId('save').click();
    await settle(900);
    return { rowCount: c.rowCount, sample: c.rows.slice(0, 6).map((r) => [r.rowKey, r.columnKeys, r.original.tags, r.row.tags]), status: await page.getByTestId('status').innerText(), after: (await changes()).rowCount };
  });
  await h.finish('scenario-v2b.json');
})();
