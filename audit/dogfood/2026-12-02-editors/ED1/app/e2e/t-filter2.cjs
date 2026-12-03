const { open, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const out = [];
  const counts = () => page.evaluate(() => {
    const rows = window.__app.rows();
    const d1 = rows.filter((r) => r.approvedAt && r.approvedAt.startsWith('2026-12-01')).length;
    const d2 = rows.filter((r) => r.approvedAt && r.approvedAt.startsWith('2026-12-02')).length;
    const nul = rows.filter((r) => !r.approvedAt).length;
    const g = window.__app.grid();
    return { d1, d2, nul, view: g.getExportData({ scope: 'view' }).rows.length, filters: JSON.stringify(g.getState().filters) };
  });
  out.push('base: ' + JSON.stringify(await counts()));
  const openFilter = async (key) => {
    const h = page.locator(`[role="columnheader"][data-ssg-col-key="${key}"]`).first();
    await h.hover();
    await h.locator('button').last().click();
    await page.waitForTimeout(200);
    await page.locator('[role="menuitem"]', { hasText: 'フィルター…' }).first().click();
    await page.waitForTimeout(600);
  };
  await openFilter('approvedAt');
  // expand tree
  const pop = page.locator('.ssg-filter-popover, [class*="filter-popover"]').first();
  const toggles = pop.locator('button:has-text("▸")');
  out.push('toggles: ' + await toggles.count());
  await toggles.first().click();
  await page.waitForTimeout(200);
  const t2 = pop.locator('button:has-text("▸")');
  out.push('toggles after: ' + await t2.count());
  if (await t2.count()) await t2.first().click();
  await page.waitForTimeout(200);
  await shot(page, 'filter-dateset-expanded');
  const labels = await pop.evaluate((el) => [...el.querySelectorAll('label, [role="treeitem"]')].map((l) => l.textContent.trim()).slice(0, 20));
  out.push('tree labels: ' + JSON.stringify(labels));
  // uncheck day 1
  const day1 = pop.getByText('1 日', { exact: true }).first();
  out.push('day1 found: ' + await day1.count());
  if (await day1.count()) { await day1.click(); await page.waitForTimeout(600); }
  out.push('after uncheck day1: ' + JSON.stringify(await counts()));
  await shot(page, 'filter-dateset-day1-off');
  // close
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  out.push('after esc: ' + JSON.stringify(await counts()));
  // clear
  await page.evaluate(() => window.__app.grid().applyState({ filters: { columnFilters: {} } }));
  await page.waitForTimeout(300);
  out.push('cleared: ' + JSON.stringify(await counts()));
  // condition: equal date 2026-12-02
  await openFilter('approvedAt');
  const sel = pop.locator('select').first();
  await sel.selectOption({ label: 'に等しい' });
  await page.waitForTimeout(200);
  const dinput = pop.locator('input[placeholder="yyyy/mm/dd"]').first();
  await dinput.click();
  await page.keyboard.type('2026/12/02');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(600);
  out.push('equals 2026/12/02: ' + JSON.stringify(await counts()));
  await shot(page, 'filter-equals');
  // 今日 preset
  await pop.locator('button', { hasText: '今日' }).first().click();
  await page.waitForTimeout(600);
  out.push('今日 preset: ' + JSON.stringify(await counts()));
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.__app.grid().applyState({ filters: { columnFilters: {} } }));
  await page.waitForTimeout(300);
  // start column (time) auto filter
  await openFilter('start');
  await shot(page, 'filter-time-auto');
  const ptext = await pop.evaluate((el) => el.innerText.slice(0, 400));
  out.push('start filter: ' + ptext.replace(/\n/g, ' | '));
  await page.keyboard.press('Escape');
  // global filter: "2026-12-01 09:15"
  await page.fill('input[placeholder="グローバルフィルター"]', '2026-12-01 09:15');
  await page.waitForTimeout(800);
  out.push('global "2026-12-01 09:15": ' + JSON.stringify(await counts()));
  await page.fill('input[placeholder="グローバルフィルター"]', '2026-12-01T09:15');
  await page.waitForTimeout(800);
  out.push('global "2026-12-01T09:15": ' + JSON.stringify(await counts()));
  await page.fill('input[placeholder="グローバルフィルター"]', '');
  console.log(out.join('\n'));
  console.log(logs.filter(l => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
