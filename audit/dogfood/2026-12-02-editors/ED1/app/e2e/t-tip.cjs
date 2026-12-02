const { open, shot, clickCell } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const k = '2026-11-02-E1002';
  await page.evaluate((t) => navigator.clipboard.writeText(t), '930');
  await clickCell(page, k, 'start'); await page.keyboard.press('Control+v'); await page.waitForTimeout(300);
  await page.mouse.move(700, 700); await page.waitForTimeout(300);
  const tips = () => page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => /時刻で入力/.test(e.textContent) && e.children.length === 0 && e.offsetParent !== null).map((e) => e.className + ':' + e.textContent));
  console.log('after move away:', JSON.stringify(await tips()));
  await page.locator(`[data-row-key="${k}"] [data-ssg-col-key="start"]`).first().hover();
  await page.waitForTimeout(1200);
  console.log('after hover:', JSON.stringify(await tips()));
  await shot(page, 'strict-invalid-tooltip2', { clip: { x: 300, y: 380, width: 500, height: 200 } });
  // keyboard: move away and back
  await page.mouse.move(700, 700);
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowUp'); await page.waitForTimeout(800);
  console.log('after keyboard select:', JSON.stringify(await tips()));
  await shot(page, 'strict-invalid-kb', { clip: { x: 300, y: 380, width: 500, height: 200 } });
  await browser.close();
})();
