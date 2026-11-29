const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const g = (fn) => page.evaluate((fn) => new Function('grid', fn)(window.__grid), fn);
  const box = await page.locator('.ssg-col-group-cell[data-ssg-col-group="q2"]').boundingBox();
  await page.mouse.click(box.x + box.width - 60, box.y + box.height / 2);
  await page.waitForTimeout(200);
  console.log('active el', await page.evaluate(() => document.activeElement?.className + ' ' + document.activeElement?.tagName));
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(300);
  let clip = await page.evaluate(() => navigator.clipboard.readText());
  console.log('clipboard after group header select: lines', clip.split(/\r?\n/).length, JSON.stringify(clip.slice(0, 120)));
  // compare: click a column header (Budget of Q2)
  const hb = await page.locator('.ssg-header-row [role="columnheader"]', { hasText: 'Budget' }).nth(1).boundingBox();
  await page.mouse.click(hb.x + 20, hb.y + hb.height / 2);
  await page.waitForTimeout(200);
  console.log('sel', JSON.stringify(await g('return grid.getSelection()')));
  console.log('active el', await page.evaluate(() => document.activeElement?.className + ' ' + document.activeElement?.tagName));
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(300);
  clip = await page.evaluate(() => navigator.clipboard.readText());
  console.log('clipboard after column header select: lines', clip.split(/\r?\n/).length, JSON.stringify(clip.slice(0, 120)));
  // cell range drag
  const c1 = await page.locator('.ssg-body-row:not(.ssg-label-row) .ssg-body-cell').nth(5).boundingBox();
  await page.mouse.click(400, 290);
  await page.keyboard.down('Shift'); await page.mouse.click(1000, 400); await page.keyboard.up('Shift');
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(300);
  clip = await page.evaluate(() => navigator.clipboard.readText());
  console.log('sel', JSON.stringify(await g('return grid.getSelection()')));
  console.log('clipboard after cell range:\n' + clip.split(/\r?\n/).map((l) => l.replace(/\t/g, '⇥')).join('\n'));
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
