const { open, BASE } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await page.goto(BASE + '/employees');
  await page.waitForSelector('.ssg-body-cell');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'shots/02-groups.png' });
  const info = await page.evaluate(() => {
    return [...document.querySelectorAll('.ssg-col-group-cell')].map((el) => {
      const r = el.getBoundingClientRect();
      return { key: el.getAttribute('data-ssg-col-group'), text: el.textContent, cls: el.className, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), colspan: el.getAttribute('aria-colspan') };
    });
  });
  console.log(JSON.stringify(info, null, 1));
  // hover group header to see grip
  const g = page.locator('.ssg-col-group-cell[data-ssg-col-group="basic"]').first();
  const b = await g.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'shots/02-groups-hover.png', clip: { x: 0, y: 100, width: 1400, height: 200 } });
  console.log('grip-like elements in group cell:', await g.evaluate((el) => el.innerHTML));
  console.log(logs.join('\n'));
  await browser.close();
})();
