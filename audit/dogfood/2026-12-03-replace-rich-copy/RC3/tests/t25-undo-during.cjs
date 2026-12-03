// 1 セル直す → すべて置換 → 置換中に Ctrl+Z
const L = require('./lib.cjs');
const throttle = Number(process.argv[2] ?? 4);
(async () => {
  const { browser, page, logs } = await L.open('http://localhost:5663/');
  const cdp = await page.context().newCDPSession(page);
  const c = page.locator('[data-row-key="1"] [data-ssg-col-key="spec"]').first();
  await c.click(); await page.keyboard.type('EDIT1'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  await L.openReplace(page, '(株)', '株式会社', '[data-row-key="4"] [data-ssg-col-key="name"]');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  await page.evaluate(() => { window.__rc3.rowsChangeLog.length = 0; window.__t0 = performance.now(); });
  await page.locator('.ssg-find-bar button', { hasText: 'すべて置換' }).click();
  await page.locator('[data-row-key="7"] [data-ssg-col-key="name"]').first().click();
  await page.keyboard.press('Control+z');
  const mid = await page.evaluate(() => ({ t: Math.round(performance.now() - window.__t0), msg: document.querySelector('.ssg-find-bar-message')?.textContent, spec1: window.__rc3.rows()[0].spec }));
  console.log('right after Ctrl+Z', mid);
  await page.waitForFunction(() => /件を置換/.test(document.querySelector('.ssg-find-bar-message')?.textContent ?? ''), null, { timeout: 60000 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await page.waitForTimeout(500);
  const st = async (l) => console.log(l, JSON.stringify(await page.evaluate(() => { const rows = window.__rc3.rows(); const ch = window.__rc3.handle().getChanges(); return { spec1: rows[0].spec, left: rows.filter((r) => r.maker.includes('(株)')).length, changes: [ch.rowCount, ch.cellCount], msg: document.querySelector('.ssg-find-bar-message')?.textContent }; })));
  await st('after replace');
  await page.locator('[data-row-key="7"] [data-ssg-col-key="name"]').first().click();
  await page.keyboard.press('Control+z'); await page.waitForTimeout(500); await st('undo#2');
  await page.keyboard.press('Control+z'); await page.waitForTimeout(500); await st('undo#3');
  await page.keyboard.press('Control+y'); await page.waitForTimeout(500); await st('redo#1');
  await page.keyboard.press('Control+y'); await page.waitForTimeout(500); await st('redo#2');
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
