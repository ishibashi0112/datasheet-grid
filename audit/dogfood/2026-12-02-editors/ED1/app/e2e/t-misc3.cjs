const { open, shot, rowVal, editorState, clickCell } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const out = [];
  const k = '2026-11-02-E1002';
  // PageDown in date editor
  await clickCell(page, k, 'day'); await page.keyboard.press('F2'); await page.waitForTimeout(200);
  const s0 = await page.evaluate(() => window.__app.grid().getScrollPosition());
  await page.keyboard.press('PageDown'); await page.waitForTimeout(200);
  const s1 = await page.evaluate(() => window.__app.grid().getScrollPosition());
  out.push(`PageDown in date editor: scroll ${JSON.stringify(s0)} -> ${JSON.stringify(s1)} editor=${JSON.stringify((await editorState(page)).value)}`);
  await page.keyboard.press('Escape');
  // undo calendar click
  await clickCell(page, k, 'day'); await page.keyboard.press('F2'); await page.waitForTimeout(250);
  await page.click('[role="dialog"] button[aria-label="2026-11-25"]'); await page.waitForTimeout(150);
  out.push('cal click -> ' + await rowVal(page, k, 'day') + ' active=' + JSON.stringify(await page.evaluate(() => window.__app.grid().getActiveCell())));
  await page.keyboard.press('Control+z'); await page.waitForTimeout(150);
  out.push('undo -> ' + await rowVal(page, k, 'day'));
  // autosize approvedAt column via menu
  const h = page.locator('[role="columnheader"][data-ssg-col-key="approvedAt"]').first();
  const w0 = await h.evaluate((e) => e.getBoundingClientRect().width);
  await h.hover(); await h.locator('button').last().click(); await page.waitForTimeout(200);
  await page.locator('[role="menuitem"]', { hasText: 'この列の幅を自動調整' }).click(); await page.waitForTimeout(400);
  const w1 = await h.evaluate((e) => e.getBoundingClientRect().width);
  out.push(`autosize approvedAt ${w0} -> ${w1}`);
  const hs = page.locator('[role="columnheader"][data-ssg-col-key="start"]').first();
  const ws0 = await hs.evaluate((e) => e.getBoundingClientRect().width);
  await hs.hover(); await hs.locator('button').last().click(); await page.waitForTimeout(200);
  await page.locator('[role="menuitem"]', { hasText: 'この列の幅を自動調整' }).click(); await page.waitForTimeout(400);
  out.push(`autosize start ${ws0} -> ${await hs.evaluate((e) => e.getBoundingClientRect().width)}`);
  const hd = page.locator('[role="columnheader"][data-ssg-col-key="day"]').first();
  const wd0 = await hd.evaluate((e) => e.getBoundingClientRect().width);
  await hd.hover(); await hd.locator('button').last().click(); await page.waitForTimeout(200);
  await page.locator('[role="menuitem"]', { hasText: 'この列の幅を自動調整' }).click(); await page.waitForTimeout(400);
  out.push(`autosize day ${wd0} -> ${await hd.evaluate((e) => e.getBoundingClientRect().width)}`);
  // after autosize, open calendar on narrow day col
  await clickCell(page, k, 'day'); await page.keyboard.press('F2'); await page.waitForTimeout(300);
  await shot(page, 'autosize-calendar', { clip: { x: 0, y: 120, width: 700, height: 460 } });
  await page.keyboard.press('Escape');
  // dark screenshot with unsaved marks & new row draft
  await clickCell(page, k, 'start'); await page.keyboard.type('10'); await page.keyboard.press('Enter');
  await page.click('[data-testid="toggle-dark"]'); await page.waitForTimeout(300);
  await page.evaluate(() => window.__app.grid().focusNewRow()); await page.waitForTimeout(300);
  await page.keyboard.type('1203'); await page.keyboard.press('Tab'); await page.waitForTimeout(200);
  await shot(page, 'dark-newrow-unsaved');
  console.log(out.join('\n'));
  console.log(logs.filter(l => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
