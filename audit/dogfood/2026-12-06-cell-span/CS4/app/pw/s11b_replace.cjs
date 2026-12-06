const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  let c = await L.cellBox(page, 'INV-2026-0001-1', 'qty');
  await page.mouse.click(c.x + 10, c.y + 10);
  await page.keyboard.press('Control+h');
  await page.waitForTimeout(300);
  await page.keyboard.type('株式会社 青葉商事');
  await page.waitForTimeout(800);
  await page.getByLabel('置換後の文字').fill('株式会社 さくら物産');
  console.log('bar before', await page.evaluate(() => document.querySelector('.invoice-grid .ssg-find-bar')?.innerText));
  await page.screenshot({ path: __dirname + '/shots/11b_bar.png', clip: { x: 700, y: 100, width: 700, height: 200 } });
  const buttons = await page.evaluate(() => [...document.querySelectorAll('.invoice-grid .ssg-find-bar button')].map((b) => b.getAttribute('aria-label') || b.textContent));
  console.log('buttons', buttons);
  await L.clearLog(page);
  // 1 つ置換
  await page.getByRole('button', { name: /^置換$/ }).click();
  await page.waitForTimeout(500);
  console.log('replace one ->', JSON.stringify((await L.lastLog(page)).calls), 'bar', await page.evaluate(() => document.querySelector('.invoice-grid .ssg-find-bar')?.innerText));
  await L.clearLog(page);
  await page.getByRole('button', { name: /すべて置換/ }).click();
  await page.waitForTimeout(800);
  const live = await page.evaluate(() => [...document.querySelectorAll('[aria-live], [role="status"]')].map((e) => e.textContent).filter(Boolean));
  console.log('replace all -> calls', (await L.lastLog(page)).calls.map((x) => x.length), 'bar', await page.evaluate(() => document.querySelector('.invoice-grid .ssg-find-bar')?.innerText), 'live', live);
  await page.screenshot({ path: __dirname + '/shots/11b_after_all.png', clip: { x: 0, y: 100, width: 1400, height: 520 } });
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
