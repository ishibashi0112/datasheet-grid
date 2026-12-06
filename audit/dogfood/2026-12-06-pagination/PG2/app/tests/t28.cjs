const { open, BASE, shot } = require('./helpers.cjs');
(async () => {
  const { browser, page } = await open({ viewport: { width: 1600, height: 900 } });
  await page.goto(BASE + '/');
  await page.waitForTimeout(1500);
  for (const w of [700, 1000, 1100]) {
    await page.evaluate((w) => { document.querySelector('.ssg-root').parentElement.style.width = w + 'px'; document.querySelector('.ssg-root').parentElement.parentElement.style.maxWidth = 'none'; }, w);
    await page.evaluate(() => { window.__grid.setPage(2); window.__grid.selectCell(105, 3); });
    await page.waitForTimeout(300);
    const box = await page.locator('nav.ssg-pager').evaluate((n) => { const b = n.parentElement.getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height }; });
    await shot(page, `bar-w${w}.png`, { clip: { x: box.x - 260, y: box.y - 4, width: Math.min(box.width + 280, 1500), height: box.height + 8 } });
  }
  await browser.close();
})();
