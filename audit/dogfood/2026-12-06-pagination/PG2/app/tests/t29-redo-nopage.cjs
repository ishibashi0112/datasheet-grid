const { open, BASE, clickCell } = require('./helpers.cjs');
(async () => {
  const { browser, page } = await open();
  await page.goto(BASE + (process.env.P || '/nopart'));
  await page.waitForTimeout(1500);
  const s = async (l) => console.log(l, JSON.stringify(await page.evaluate(() => {
    const g = window.__nopart; const rows = [...document.querySelectorAll('[role=row][data-row-key]')].map((r) => +r.getAttribute('aria-rowindex'));
    return { active: g.getActiveCell(), firstRendered: Math.min(...rows) - 1, lastRendered: Math.max(...rows) - 1, scrollTop: Math.round(g.getScrollPosition?.().top ?? -1) };
  })));
  await clickCell(page, 'SKU-00260', 'qty'); await page.keyboard.type('22'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  await s('edited row 260');
  await clickCell(page, 'SKU-00105', 'name'); await s('active row 105');
  await page.keyboard.press('Control+z'); await page.waitForTimeout(250); await s('undo');
  await clickCell(page, 'SKU-01502', 'name'); await s('active row 1502');
  await page.keyboard.press('Control+y'); await page.waitForTimeout(250); await s('redo');
  await browser.close();
})();
