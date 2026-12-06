const { open, shot, cellAtHeader } = require('./common.cjs');
(async () => {
  const mode = process.argv[2] || 'signal';
  const base = process.argv[3] || 'http://localhost:5685';
  const { browser, page, logs } = await open(`${base}/?mode=${mode}&delay=2500&savefail=0`);
  const log = (...a) => console.log(...a);
  await page.waitForFunction(() => window.__pg5.rows().length > 0, null, { timeout: 15000 });
  await page.waitForTimeout(400);
  log('state keys', JSON.stringify(Object.keys(await page.evaluate(() => window.__pg5.grid().getState()))));
  const probe = () => page.evaluate(() => ({ root: !!document.querySelector('.ssg-root--loading'), busy: document.querySelector('[role="grid"]').getAttribute('aria-busy'), bar: !!document.querySelector('.ssg-refetch-bar'), active: document.activeElement?.className, flag: window.__pg5.loadingFlag(), fetches: window.__pg5.serverLog.length }));
  let c = await cellAtHeader(page, 4, 'memo');
  await page.mouse.click(c.x, c.y);
  await page.keyboard.press('F2'); await page.keyboard.press('Control+A');
  await page.keyboard.type('開いたまま');
  log('before reload', JSON.stringify(await probe()));
  await page.evaluate(() => { void window.__pg5.reload(); });
  for (const t of [50, 300, 800]) { await page.waitForTimeout(t); log(`+${t}`, JSON.stringify(await probe())); }
  await shot(page, `t08-${mode}-editor-open-loading.png`);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  log('after Enter', JSON.stringify(await probe()), 'memo', JSON.stringify(await page.evaluate((k) => window.__pg5.rows().find((r) => String(r.id) === k).memo, c.key)));
  // 編集なしで reload
  await page.waitForFunction(() => !document.querySelector('.ssg-root--loading'), null, { timeout: 15000 });
  await page.waitForTimeout(300);
  await page.evaluate(() => { void window.__pg5.reload(); });
  await page.waitForTimeout(100);
  log('reload without editor', JSON.stringify(await probe()));
  await browser.close();
})();
