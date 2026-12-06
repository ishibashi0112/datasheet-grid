const { open, pt, state } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open();
  await page.evaluate(() => window.__grid.scrollToRow(60, { align: 'start' })); await page.waitForTimeout(300);
  for (const k of ['ArrowRight', 'Tab', 'ArrowDown']) {
    const p = await pt(page, 70, 'dept');
    await page.mouse.click(p.x, p.y); await page.waitForTimeout(150);
    await page.keyboard.press(k); await page.waitForTimeout(250);
    const s = await state(page);
    console.log('click 部署@70 then', k, JSON.stringify(s.active), 'key', s.activeKey);
    await page.evaluate(() => window.__grid.scrollToRow(60, { align: 'start' })); await page.waitForTimeout(300);
  }
  await browser.close();
})();
