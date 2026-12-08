const { open, menuItems, closeMenu } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open('rows=2000&headerFilters=1');
  const info = await page.evaluate(() => {
    const i = document.querySelector('.ssg-header-filter-row input');
    const r = i.getBoundingClientRect();
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return { r: [r.x, r.y, r.width, r.height], top: top && (top.tagName + '.' + top.className) };
  });
  console.log(JSON.stringify(info));
  await page.mouse.click(info.r[0] + info.r[2] / 2, info.r[1] + info.r[3] / 2, { button: 'right' });
  await page.waitForTimeout(300);
  console.log(JSON.stringify(await menuItems(page)), JSON.stringify(await page.evaluate(() => window.__lastCtx)));
  await page.screenshot({ path: 'shots/hf.png' });
  await browser.close();
})();
