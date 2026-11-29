const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs, shot } = await open();
  const g = (fn) => page.evaluate((fn) => new Function('grid', fn)(window.__grid), fn);
  const head = (s, n = 4) => s.split('\r\n').slice(0, n).join('\n');
  // open column menu on Q1 Budget (first "Budget" header)
  const hdr = page.locator('.ssg-header-row [role="columnheader"]', { hasText: 'Budget' }).first();
  const hb = await hdr.boundingBox();
  await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2); await page.waitForTimeout(200);
  await hdr.locator('button').first().click(); await page.waitForTimeout(300);
  console.log('menu:', await page.locator('.ssg-menu-panel').textContent());
  await page.locator('.ssg-menu-panel').getByText('Pin column').click(); await page.waitForTimeout(300);
  console.log('submenu:', (await page.locator('.ssg-menu-panel').allTextContents()).join(' || '));
  await page.locator('.ssg-menu-panel').last().getByText(/Pin left|Left/).first().click(); await page.waitForTimeout(400);
  await page.mouse.move(700, 500);
  await shot('17-q1budget-pinned-left');
  console.log('order', (await g('return grid.getState().columns')).map((c) => `${c.key}${c.pinned ? ':' + c.pinned : ''}`).join(','));
  console.log(await page.evaluate(() => [...document.querySelectorAll('.ssg-col-group-cell')].map((e) => { const r = e.getBoundingClientRect(); return `${e.dataset.ssgColGroup} "${e.textContent.trim().slice(0, 20)}" ${Math.round(r.x)}..${Math.round(r.right)} ci=${e.getAttribute('aria-colindex')} cs=${e.getAttribute('aria-colspan')}`; }).join('\n')));
  console.log('--- CSV\n' + head(await g("return grid.exportCsv({ includeColumnGroups: true })"), 3));
  console.log('groups', JSON.stringify((await g("return grid.getExportData({ includeColumnGroups: true })")).columnGroups));
  // click the left-pane part of Q1 group header -> select
  const q1Cells = page.locator('.ssg-col-group-cell[data-ssg-col-group="q1"]');
  console.log('q1 header pieces', await q1Cells.count());
  const b0 = await q1Cells.nth(0).boundingBox();
  await page.mouse.click(b0.x + b0.width - 10, b0.y + b0.height / 2);
  await page.waitForTimeout(200);
  console.log('sel after click q1 piece 0', JSON.stringify(await g('return grid.getSelection()')));
  const b1 = await q1Cells.nth(1).boundingBox();
  await page.mouse.click(b1.x + b1.width - 30, b1.y + b1.height / 2);
  await page.waitForTimeout(200);
  console.log('sel after click q1 piece 1', JSON.stringify(await g('return grid.getSelection()')));
  // collapse q1 while split
  await g("grid.setColumnGroupOpen('q1', false)"); await page.waitForTimeout(300);
  await shot('17-q1-split-collapsed');
  console.log('cols visible after collapse', JSON.stringify((await g("return grid.getExportData({ includeColumnGroups: true })")).columns.map((c) => c.key)));
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
