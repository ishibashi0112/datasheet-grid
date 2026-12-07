// Scenario 3: filter by value on each column type, sort, chip, and count check
const L = require('./lib');
const { launch, gotoGrid, clickCell, menuItems, clickMenuItem, state, rows, SHOTS } = L;
(async () => {
  const { browser, page, logs } = await launch();
  await gotoGrid(page, '/orders');
  const all = await rows(page);
  const shown = () => page.evaluate(() => window.__mn2.handle().getRowCounts());
  const cases = [
    ['o-1', 'region', (r, t) => r.region === t.region],
    ['o-1', 'amount', (r, t) => r.amount === t.amount],
    ['o-1', 'orderedAt', (r, t) => r.orderedAt === t.orderedAt],
    ['o-1', 'status', (r, t) => r.status === t.status],
    ['o-1', 'customer', (r, t) => r.customer === t.customer],
    ['o-2', 'note', (r, t) => r.note === ''],
    ['o-1', 'orderNo', (r, t) => r.orderNo === t.orderNo],
  ];
  for (const [rk, col, pred] of cases) {
    await page.evaluate(() => window.__mn2.handle().applyState({ filters: { globalText: '', columnFilters: {} } }));
    await page.waitForTimeout(200);
    await clickCell(page, rk, col, { button: 'right' });
    await page.waitForTimeout(200);
    const items = await menuItems(page);
    const f = items.find((i) => /Filter by/.test(i));
    await clickMenuItem(page, f.replace(/^\(x\) /, '').replace(/ <.*$/, ''));
    await page.waitForTimeout(400);
    const st = await state(page);
    const target = all.find((r) => r.id === rk);
    const expected = all.filter((r) => pred(r, target)).length;
    const c = await shown();
    const chip = await page.$$eval('.ssg-bar-chip, .ssg-filter-chip', (els) => els.map((e) => e.textContent.trim()).filter((t) => t));
    console.log(`${col}: item=${f} filters=${JSON.stringify(st.filters)} shown=${JSON.stringify(c)} expected=${expected} chips=${JSON.stringify(chip)}`);
    if (col === 'region') await page.screenshot({ path: `${SHOTS}/s3-filter-region.png` });
  }
  await page.keyboard.press('Escape');
  console.log(logs.filter((l) => !/HMR|Fast Refresh|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
