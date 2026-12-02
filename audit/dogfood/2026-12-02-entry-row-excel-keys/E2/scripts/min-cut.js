const { open, SHOTS } = require('./lib');
(async () => {
  for (const v of ['', 'motion']) {
    const { browser, page } = await open({ path: '/min?v=' + v, scale: 2 });
    await page.locator('[role=row][data-row-key="a"] [data-ssg-col-key="name"]').first().click();
    await page.keyboard.press('Shift+ArrowDown');
    await page.keyboard.press('Control+x');
    await page.waitForTimeout(200);
    await page.locator('[role=row][data-row-key="c"] [data-ssg-col-key="qty"]').first().click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/min-cut2-${v || 'nomotion'}.png`, clip: { x: 0, y: 60, width: 340, height: 160 } });
    const ov = await page.evaluate(() => { const e = document.querySelector('.ssg-copy-range-overlay'); return e ? getComputedStyle(e).outlineStyle + ' ' + getComputedStyle(e).borderStyle + ' ' + e.getAttribute('style') : null; });
    console.log(v || 'nomotion', ov);
    await browser.close();
  }
})();
