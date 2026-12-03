// 置換中にセルのエディタを開いたまま置換が終わる → 何も変えずに Enter / Esc
const L = require('./lib.cjs');
const throttle = Number(process.argv[2] ?? 4);
const key = process.argv[3] ?? 'Enter';
(async () => {
  const { browser, page, logs } = await L.open('http://localhost:5663/');
  const cdp = await page.context().newCDPSession(page);
  await L.openReplace(page, '(株)', '株式会社');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  await page.evaluate(() => { window.__rc3.rowsChangeLog.length = 0; });
  await page.locator('.ssg-find-bar button', { hasText: 'すべて置換' }).click();
  await page.locator('[data-row-key="5"] [data-ssg-col-key="maker"]').first().dblclick();
  const ed = () => page.evaluate(() => ({ editor: document.querySelector('.ssg-cell-editor-input')?.value ?? null, row5: window.__rc3.rows()[4].maker, msg: document.querySelector('.ssg-find-bar-message')?.textContent, log: window.__rc3.rowsChangeLog.length }));
  console.log('editor opened', JSON.stringify(await ed()));
  await page.waitForFunction(() => /件を置換/.test(document.querySelector('.ssg-find-bar-message')?.textContent ?? ''), null, { timeout: 60000 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await page.waitForTimeout(500);
  console.log('replace done', JSON.stringify(await ed()));
  await page.keyboard.press(key); await page.waitForTimeout(400);
  console.log(`after ${key}`, JSON.stringify(await ed()), 'changes row5', JSON.stringify(await page.evaluate(() => window.__rc3.handle().getChanges().rows.find((r) => r.rowKey === 5)?.columnKeys)));
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
