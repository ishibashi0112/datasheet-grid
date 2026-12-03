// すべて置換の途中で × を押す(ボタンからの replaceAll の Promise も見る)
const L = require('./lib.cjs');
const throttle = Number(process.argv[2] ?? 4);
const via = process.argv[3] ?? 'bar';
(async () => {
  const { browser, page, logs } = await L.open('http://localhost:5663/');
  const cdp = await page.context().newCDPSession(page);
  await page.evaluate(() => { window.__done = null; });
  if (via === 'bar') {
    await L.openReplace(page, '(株)', '株式会社');
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
    await page.locator('.ssg-find-bar button', { hasText: 'すべて置換' }).click();
  } else {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
    await page.evaluate(() => { const h = window.__rc3.handle(); h.openFind({ query: '(株)', replace: true }); h.replaceAll('株式会社').then((r) => { window.__done = r; }); });
  }
  await page.waitForTimeout(300);
  console.log('msg before close', await page.locator('.ssg-find-bar-message').textContent());
  await page.getByRole('button', { name: '検索を閉じる' }).click();
  console.log('closed?', await page.locator('.ssg-find-bar').count());
  for (let i = 0; i < 10; i++) { await page.waitForTimeout(1500); const s = await page.evaluate(() => ({ left: window.__rc3.rows().filter((r) => r.maker.includes('(株)')).length, done: window.__done, log: window.__rc3.rowsChangeLog.length })); if (i % 3 === 2 || s.done) console.log(i, JSON.stringify(s)); if (s.done) break; }
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await page.waitForTimeout(1500);
  console.log('final', JSON.stringify(await page.evaluate(() => ({ left: window.__rc3.rows().filter((r) => r.maker.includes('(株)')).length, done: window.__done, log: window.__rc3.rowsChangeLog.length, changes: window.__rc3.handle().getChanges().cellCount }))));
  await page.locator('[data-row-key="4"] [data-ssg-col-key="name"]').first().click();
  await page.keyboard.press('Control+h'); await page.waitForTimeout(300);
  console.log('reopen: msg', JSON.stringify(await page.locator('.ssg-find-bar-message').textContent()), 'buttons', await page.evaluate(() => [...document.querySelectorAll('.ssg-find-bar-text-btn')].map((b) => b.textContent + (b.disabled ? '(off)' : '')).join(' ')));
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
