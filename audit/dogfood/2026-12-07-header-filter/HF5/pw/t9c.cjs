const { open, counts, filters, filterInput } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '');
  const out = [];
  // 打って 300ms 以内に表の行を押す
  await (await filterInput(page, 'staff')).click();
  await page.keyboard.type('鈴木');
  const hb = await page.locator('.ssg-header-filter-cell[data-ssg-header-filter-key="content"]').boundingBox();
  await page.mouse.click(hb.x + 50, hb.y + hb.height + 50);
  await page.waitForTimeout(30);
  out.push('表を押した直後 f=' + JSON.stringify((await filters(page)).columnFilters));
  await page.waitForTimeout(600);
  out.push('600ms 後 f=' + JSON.stringify((await filters(page)).columnFilters) + ' input=' + await (await filterInput(page, 'staff')).inputValue());
  // 打って 300ms 以内にほかの欄を押す
  await (await filterInput(page, 'note')).click();
  await page.keyboard.type('要確認');
  await (await filterInput(page, 'content')).click();
  await page.waitForTimeout(30);
  out.push('ほかの欄を押した直後 f=' + JSON.stringify((await filters(page)).columnFilters));
  // 打って 300ms 以内に並べ替え(見出しのクリック)
  await page.keyboard.type('冷蔵');
  const h = await page.locator('.ssg-header-cell[data-ssg-col-key="count"]').filter({ hasNot: page.locator('input') }).first().boundingBox();
  await page.mouse.click(h.x + 20, h.y + h.height / 2);
  await page.waitForTimeout(30);
  out.push('見出しを押した直後 f=' + JSON.stringify((await filters(page)).columnFilters) + ' sort=' + JSON.stringify((await page.evaluate(() => window.__grid.getState().sort))));
  await page.waitForTimeout(600);
  out.push('600ms 後 f=' + JSON.stringify((await filters(page)).columnFilters) + ' sort=' + JSON.stringify((await page.evaluate(() => window.__grid.getState().sort))) + ' shown=' + (await counts(page)).shown);
  console.log(out.join('\n'));
  console.log(logs.filter((l) => !l.includes('[vite]')).map((l) => l.split('\n')[0].slice(0, 220)).join('\n'));
  await browser.close();
})();
