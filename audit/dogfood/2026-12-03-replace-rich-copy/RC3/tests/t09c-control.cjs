// 対照: 置換していないときに同じ打ち方(CPU 4 倍遅く)
const L = require('./lib.cjs');
const url = process.argv[2] ?? 'http://localhost:5663/';
const throttle = Number(process.argv[3] ?? 4);
const findOpen = process.argv[4] === 'find';
(async () => {
  const { browser, page, logs } = await L.open(url);
  const cdp = await page.context().newCDPSession(page);
  if (findOpen) await L.openReplace(page, '(株)', '株式会社', '[data-row-key="1"] [data-ssg-col-key="name"]');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  const c2 = page.locator('[data-row-key="7"] [data-ssg-col-key="name"]').first();
  await c2.click();
  await page.keyboard.type('品名を直した');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(3000);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await page.waitForTimeout(300);
  console.log(await page.evaluate(() => ({ r7: window.__rc3.rows()[6].name, editor: document.activeElement?.className })));
  await browser.close();
})();
