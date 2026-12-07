const { open, menuItems, rclick, click, rowHeaderBox, closeMenu, rclickEl } = require('./lib.cjs');
const results = {};
async function rh(page, rk) {
  const b = await rowHeaderBox(page, rk);
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { button: 'right' });
  await page.waitForTimeout(250);
  const m = await menuItems(page); await closeMenu(page); return m;
}
async function rc(page, rk, ck) { await rclick(page, rk, ck); const m = await menuItems(page); await closeMenu(page); return m; }
const fmt = (m) => (m && m.items ? `${m.name}: ${m.items.join(' | ')}` : JSON.stringify(m));
(async () => {
  const which = process.argv[2];
  const run = async (name, q, fn) => {
    if (which && which !== name) return;
    const { browser, page, logs } = await open('rows=2000&' + q);
    const r = {};
    try { await fn(page, r); } catch (e) { r.error = e.message; }
    r.logs = logs.filter((l) => !/vite|DevTools/.test(l));
    console.log(`\n### ${name} (${q})`);
    for (const [k, v] of Object.entries(r)) console.log(`- ${k}: ${typeof v === 'string' ? v : fmt(v)}`);
    await browser.close();
  };
  await run('readOnly', 'readOnly=1', async (page, r) => {
    r.cell = await rc(page, 'T000005', 'amount');
    r.noteCell = await rc(page, 'T000002', 'memo');
    r.rowHeader = await rh(page, 'T000005');
  });
  await run('loading', 'loading=1', async (page, r) => {
    r.cell = await rc(page, 'T000005', 'amount');
    r.noteCell = await rc(page, 'T000002', 'memo');
    r.rowHeader = await rh(page, 'T000005');
  });
  await run('tree', 'tree=1', async (page, r) => {
    r.parentMemo = await rc(page, 'T000001', 'memo');
    r.parentAmountAgg = await rc(page, 'T000001', 'amount');
    r.childAmount = await rc(page, 'T000002', 'amount');
    r.rowHeader = await rh(page, 'T000002');
  });
  await run('rowGroup', 'rowGroup=1', async (page, r) => {
    // グループ行
    const groupRow = await page.$('[role="row"]:not([data-row-key])');
    r.groupRowsInfo = JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row')].slice(0, 4).map((e) => ({ k: e.getAttribute('data-row-key'), cls: e.className, t: e.textContent.slice(0, 40) }))));
    const ok = await rclickEl(page, '.ssg-body-row[data-pane="center"]:not([data-row-key]) [role="gridcell"]');
    r.groupRow = ok ? await menuItems(page) : 'no group row el';
    await closeMenu(page);
    const ok2 = await rclickEl(page, '.ssg-body-row[data-pane="left"]:not([data-row-key]) [role="rowheader"]');
    r.groupRowHeader = ok2 ? await menuItems(page) : 'no group row header';
    await closeMenu(page);
    r.dataRow = await rc(page, 'T000003', 'amount');
    r.dataRowHeader = await rh(page, 'T000003');
  });
  await run('newRow', 'newRow=1', async (page, r) => {
    await page.evaluate(() => window.__mn3.grid().scrollToBottom());
    await page.waitForTimeout(600);
    r.rowsInfo = JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[data-pane="center"].ssg-body-row')].slice(-2).map((e) => ({ k: e.getAttribute('data-row-key'), cls: e.className }))));
    const ok = await rclickEl(page, '.ssg-body-row--new[data-pane="center"] [role="gridcell"][data-ssg-col-key="memo"]');
    r.entryRow = ok ? await menuItems(page) : 'no entry row';
    await closeMenu(page);
    const ok2 = await rclickEl(page, '.ssg-body-row--new[data-pane="left"] [role="rowheader"]');
    r.entryRowHeader = ok2 ? await menuItems(page) : 'no entry row header';
    await closeMenu(page);
    r.lastData = await rc(page, 'T002000', 'memo');
  });
  await run('span', 'span=1', async (page, r) => {
    r.spanInfo = JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.ssg-body-cell--spanned')].slice(0, 4).map((e) => ({ k: e.closest('[role=row]').getAttribute('data-row-key'), c: e.getAttribute('data-ssg-col-key'), rs: e.getAttribute('data-ssg-row-span') }))));
    r.spannedDate = await rc(page, 'T000001', 'date');
    r.spannedDept = await rc(page, 'T000001', 'dept');
    r.spannedDept2 = await rc(page, 'T000011', 'dept');
    r.plain = await rc(page, 'T000003', 'memo');
  });
  await run('pagination', 'pagination=1', async (page, r) => {
    r.page1 = await rc(page, 'T000005', 'amount');
    await page.evaluate(() => window.__mn3.grid().setPage(3));
    await page.waitForTimeout(500);
    r.page4row = await rc(page, 'T000305', 'amount');
    r.page4rowHeader = await rh(page, 'T000305');
  });
  await run('pinned', 'pinned=1', async (page, r) => {
    const ok = await rclickEl(page, '.ssg-pinned-row [role="gridcell"], [data-ssg-pinned] [role="gridcell"]');
    r.pinnedTop = ok ? await menuItems(page) : 'no pinned el';
    await closeMenu(page);
    const ok2 = await rclickEl(page, '.ssg-total-row [role="gridcell"], .ssg-total-cell');
    r.totalRow = ok2 ? await menuItems(page) : 'no total el';
    await closeMenu(page);
  });
  await run('headerFilters', 'headerFilters=1', async (page, r) => {
    const ok = await rclickEl(page, '.ssg-header-filter-row input');
    r.headerFilterInput = ok ? await menuItems(page) : 'no hf';
    await closeMenu(page);
    r.cell = await rc(page, 'T000005', 'amount');
  });
  await run('track', 'track=1', async (page, r) => {
    await click(page, 'T000005', 'amount');
    await page.keyboard.type('123');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    r.unsavedCell = await rc(page, 'T000005', 'amount');
    r.sameRowOther = await rc(page, 'T000005', 'memo');
    r.clean = await rc(page, 'T000008', 'memo');
  });
  await run('diff', 'diff=1', async (page, r) => {
    await click(page, 'T000005', 'amount');
    await page.keyboard.type('123');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    // T000006 を消す(メニューから)
    await rclick(page, 'T000006', 'memo');
    await page.getByRole('menuitem', { name: '行を削除' }).click();
    await page.waitForTimeout(500);
    r.rowsInfo = JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[data-pane="center"].ssg-body-row')].slice(0, 8).map((e) => ({ k: e.getAttribute('data-row-key'), cls: e.className }))));
    const ok = await rclickEl(page, '.ssg-body-row--removed[data-pane="center"] [role="gridcell"]');
    r.removedRow = ok ? await menuItems(page) : 'no removed row';
    await closeMenu(page);
    r.changed = await rc(page, 'T000005', 'amount');
  });
  await run('plain', 'plain=1', async (page, r) => {
    r.cell = await rc(page, 'T000005', 'amount');
  });
})();
