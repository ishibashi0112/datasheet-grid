// 複数選択の続き: グローバルフィルター・列フィルター・並べ替え・ツールチップ・Ctrl+D
const { start, BASE } = require('./v2common.cjs');

(async () => {
  const h = await start('v2b2');
  const { page, step, shot, key, settle, cell, rowValue, rowsValue } = h;
  await page.goto(`${BASE}/#v2-orders`);
  await page.waitForSelector('.ssg-body-cell');
  await settle(700);
  const topBar = async () => (await page.locator('.ssg-bar--top').innerText()).replace(/\s+/g, ' ');
  const viewIds = () => page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"]:not(.ssg-pinned-row)')].map((r) => Number(r.getAttribute('data-row-key'))));

  await step('ms:global-filter', async () => {
    const res = {};
    for (const q of ['屋外', 'outdoor', '屋外、夜間', 'outdoor night', 'door', '外']) {
      await page.locator('input[placeholder="グローバルフィルター"]').fill(q);
      await settle(700);
      const ids = (await viewIds()).slice(0, 3);
      res[q] = { bar: (await topBar()).slice(0, 30), sample: await rowsValue(ids, 'tags') };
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
    await pop.getByText('（すべて選択）').click();
    await pop.getByText('夜間', { exact: true }).click();
    await settle(700);
    const bar = await topBar();
    const state = await page.evaluate(() => window.__grid.getState().filters);
    await shot('ms-filter-night');
    await key('Escape');
    await settle(300);
    const ids = (await viewIds()).slice(0, 8);
    const vals = await rowsValue(ids, 'tags');
    // 除く
    await page.evaluate(() => window.__grid.applyState({ filters: { columnFilters: { tags: { kind: 'set', values: ['night'], mode: 'exclude' } } } }));
    await settle(600);
    const exBar = await topBar();
    const exVals = await rowsValue((await viewIds()).slice(0, 8), 'tags');
    // 空白
    await page.evaluate(() => window.__grid.applyState({ filters: { columnFilters: { tags: { kind: 'set', values: [''] } } } }));
    await settle(600);
    const blankBar = await topBar();
    const blankVals = await rowsValue((await viewIds()).slice(0, 4), 'tags');
    await page.evaluate(() => window.__grid.applyState({ filters: { columnFilters: {} } }));
    await settle(500);
    return { text, bar, state, vals, exBar, exVals, blankBar, blankVals };
  });
  await step('ms:text-filter-on-tags', async () => {
    const res = {};
    for (const [name, f] of [
      ['contains 屋外', { kind: 'text', value: '屋外' }],
      ['contains outdoor', { kind: 'text', value: 'outdoor' }],
    ]) {
      await page.evaluate((f) => window.__grid.applyState({ filters: { columnFilters: { tags: f } } }), f);
      await settle(600);
      res[name] = { bar: (await topBar()).slice(0, 30), vals: await rowsValue((await viewIds()).slice(0, 4), 'tags') };
    }
    await page.evaluate(() => window.__grid.applyState({ filters: { columnFilters: {} } }));
    await settle(500);
    return res;
  });
  await step('ms:sort-by-tags', async () => {
    await cell(1, 'tags').click();
    await key('Alt+ArrowDown');
    await settle(300);
    await page.locator('[role="menuitemradio"], [role="menuitem"]').filter({ hasText: '昇順' }).first().click();
    await settle(700);
    const ids = await viewIds();
    const vals = (await rowsValue(ids, 'tags')).map((v) => JSON.stringify(v));
    const labels = [];
    for (const id of ids.slice(0, 14)) labels.push((await cell(id, 'tags').innerText()).replace(/\n/g, ' '));
    await shot('ms-sorted');
    return { firstValues: vals.slice(0, 14), labels };
  });
  await step('ms:sort-adjacency-check', async () => {
    // 全件の並びで、同じ中身(並び違い)の行が離れていないか
    const res = await page.evaluate(() => {
      const st = window.__grid;
      const rows = window.__rows;
      const order = [];
      for (const r of rows) order.push([st.getViewRowIndex(r.id), r.tags]);
      order.sort((a, b) => a[0] - b[0]);
      const keyOf = (t) => [...t].sort().join('|');
      const seen = new Map();
      const splits = [];
      let prev = null;
      for (const [i, t] of order) {
        const k = keyOf(t);
        if (k !== prev) {
          if (seen.has(k)) splits.push({ key: k, firstRun: seen.get(k), againAt: i });
          else seen.set(k, i);
        }
        prev = k;
      }
      return { splits: splits.slice(0, 6), count: splits.length };
    });
    await page.evaluate(() => window.__grid.applyState({ sort: [] }));
    await settle(400);
    return res;
  });
  await step('ms:tooltip', async () => {
    const id = await page.evaluate(() => window.__rows.find((r) => r.tags.length >= 3)?.id ?? null);
    if (id == null) {
      // 3 つ付ける
      await cell(5, 'tags').click();
      await key('Enter');
      await settle(300);
      for (let i = 0; i < 4; i++) {
        await key('ArrowDown');
        await key(' ');
      }
      await key('Enter');
      await settle(300);
    }
    const target = id ?? 5;
    await page.mouse.move(10, 10);
    await settle(200);
    await cell(target, 'tags').hover();
    await settle(1000);
    const tip = await page.locator('[role="tooltip"]').allInnerTexts();
    await shot('ms-tooltip');
    return { target, tags: await rowValue(target, 'tags'), tip, title: await cell(target, 'tags').getAttribute('data-ssg-tooltip') };
  });
  await step('ms:ctrl-d-different-values', async () => {
    const before = await rowsValue([30, 31, 32, 33], 'tags');
    await cell(30, 'tags').click().catch(async () => {
      await page.evaluate(() => window.__grid.scrollToRow(28));
      await settle(300);
      await cell(30, 'tags').click();
    });
    await page.keyboard.down('Shift');
    await cell(33, 'tags').click();
    await page.keyboard.up('Shift');
    await key('Control+d');
    await settle(300);
    const vals = await rowsValue([30, 31, 32, 33], 'tags');
    const shared = await page.evaluate(() => {
      const rs = [30, 31, 32, 33].map((id) => window.__rows.find((r) => r.id === id).tags);
      return rs.map((a, i) => rs.findIndex((b) => b === a) !== i);
    });
    return { before, vals, shared };
  });
  await h.finish('scenario-v2b2.json');
})();
