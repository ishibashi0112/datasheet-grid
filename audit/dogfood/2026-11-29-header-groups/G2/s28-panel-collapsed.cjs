const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs, shot } = await open();
  const g = (fn) => page.evaluate((fn) => new Function('grid', fn)(window.__grid), fn);
  await g("grid.setColumnGroupOpen('q1', false)"); await page.waitForTimeout(300);
  const owner = page.locator('.ssg-header-row [role="columnheader"]', { hasText: 'Owner' });
  const ob = await owner.boundingBox();
  await page.mouse.move(ob.x + ob.width / 2, ob.y + ob.height / 2); await page.waitForTimeout(150);
  await owner.locator('button').last().click(); await page.waitForTimeout(300);
  await page.locator('.ssg-menu-panel').getByText('Choose columns').click(); await page.waitForTimeout(500);
  await page.evaluate(() => { const l = document.querySelector('[role="dialog"] .ssg-chooser-list'); l.scrollTop = 90; });
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'shots/28-panel-q1-collapsed.png', clip: { x: 1050, y: 140, width: 380, height: 430 } });
  const q1 = await page.evaluate(() => { const grp = document.querySelector('[role="dialog"] [data-chooser-group="q1"]'); return { cls: grp.className, html: grp.querySelector('.ssg-chooser-group-heading').outerHTML.slice(0, 300), items: [...grp.querySelectorAll('[data-chooser-row]')].map((r) => `${r.textContent.trim()} pressed=${r.querySelector('button').getAttribute('aria-pressed')} cls=${r.className}`) }; });
  console.log(JSON.stringify(q1, null, 1));
  // uncheck Q1 Budget while collapsed
  const colsBefore = (await g('return grid.getExportData()')).columns.map((c) => c.key).join(',');
  await page.locator('[role="dialog"] [data-chooser-group="q1"] [data-chooser-row] button', { hasText: 'Actual' }).click(); await page.waitForTimeout(300);
  const colsAfter = (await g('return grid.getExportData()')).columns.map((c) => c.key).join(',');
  console.log('visible cols before', colsBefore, '\n after unchecking Q1 Actual (the kept column)', colsAfter);
  await page.screenshot({ path: 'shots/28-after-uncheck-kept.png' });
  console.log('q1 header present?', await page.locator('.ssg-col-group-cell[data-ssg-col-group="q1"]').count());
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
