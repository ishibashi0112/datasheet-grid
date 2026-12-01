const { open, gotoRoster, domMarks, cell } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await gotoRoster(page);
  await (await cell(page, 'E00002', 'salary')).click();
  await page.keyboard.type('450000');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  const sl = await page.evaluate(() => window.__grid.getScrollPosition());
  console.log('scroll', sl);
  await (await cell(page, 'E00009', 'name')).click();
  await page.keyboard.press('Delete');
  await page.waitForTimeout(300);
  await page.mouse.move(700, 120);
  await page.waitForTimeout(300);
  await page.screenshot({ path: '../shots/05-invalid-pinned-full.png' });
  const info = await page.evaluate(() => {
    const c = document.querySelector('.ssg-body-row[data-row-key="E00009"] .ssg-body-cell[data-ssg-col-key="name"]');
    const row = c.closest('.ssg-body-row');
    return { cellBg: getComputedStyle(c).backgroundColor, rowBg: getComputedStyle(row).backgroundColor, cls: c.className };
  });
  console.log(info);
  // tooltip on invalid + unsaved
  await (await cell(page, 'E00009', 'name')).hover();
  await page.waitForTimeout(1200);
  console.log(await page.evaluate(() => [...document.querySelectorAll('.ssg-tooltip')].map((t) => ({ text: t.textContent, vis: getComputedStyle(t).visibility, op: getComputedStyle(t).opacity, disp: getComputedStyle(t).display }))));
  await page.screenshot({ path: '../shots/06-invalid-tooltip.png', clip: { x: 0, y: 240, width: 700, height: 400 } });
  await browser.close();
})();
