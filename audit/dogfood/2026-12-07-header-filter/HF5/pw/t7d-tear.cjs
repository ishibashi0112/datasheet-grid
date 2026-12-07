const { open, counts, filters, filterInput } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '');
  const mark = async (m) => { await page.evaluate((m) => console.log('MARK ' + m), m); };
  await page.getByRole('button', { name: '件数: 3 未満 または 20 以上' }).click();
  await page.waitForTimeout(500);
  // 表の 1 行目の件数を押して ↑ で要約へ
  const hb = await page.locator('.ssg-header-filter-cell[data-ssg-header-filter-key="count"]').boundingBox();
  await page.mouse.click(hb.x + 30, hb.y + hb.height + 15);
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(300);
  await mark('focus on summary via ↑: ' + await page.evaluate(() => document.activeElement?.className));
  await page.locator('.ssg-header-filter-cell[data-ssg-header-filter-key="count"] .ssg-header-filter-clear').click();
  await page.waitForTimeout(500);
  await mark('after × (focus was on summary)');
  await page.getByRole('button', { name: '件数: 3 未満 または 20 以上' }).click();
  await page.waitForTimeout(500);
  await mark('applyState again; focus=' + await page.evaluate(() => document.activeElement?.className));
  await page.locator('.ssg-header-filter-cell[data-ssg-header-filter-key="count"] .ssg-header-filter-clear').click();
  await page.waitForTimeout(500);
  await mark('after × (focus elsewhere)');
  // キーで × 相当? summary にフォーカスして Delete/Backspace
  await page.getByRole('button', { name: '件数: 3 未満 または 20 以上' }).click();
  await page.waitForTimeout(300);
  await page.mouse.click(hb.x + 30, hb.y + hb.height + 15);
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(600);
  await mark('summary Enter → popover? ' + await page.evaluate(() => !!document.querySelector('.ssg-filter-popover')));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await page.keyboard.press('Delete');
  await page.waitForTimeout(300);
  await mark('summary Delete: f=' + JSON.stringify((await filters(page)).columnFilters.count ?? null));
  await page.keyboard.press('Backspace');
  await page.waitForTimeout(300);
  await mark('summary Backspace: f=' + JSON.stringify((await filters(page)).columnFilters.count ?? null));
  // 要約にフォーカスがあるとき、文字を打つと?
  await page.keyboard.type('5');
  await page.waitForTimeout(500);
  await mark('summary に 5 を打つ: f=' + JSON.stringify((await filters(page)).columnFilters.count ?? null) + ' focus=' + await page.evaluate(() => document.activeElement?.className) + ' active=' + JSON.stringify(await page.evaluate(() => window.__grid.getActiveCell())) + ' editing? ' + await page.evaluate(() => !!document.querySelector('.ssg-editor, .ssg-cell-editor, [class*="editor"] input')));
  console.log(logs.filter((l) => !l.includes('[vite]')).map((l) => l.split('\n')[0].slice(0, 800)).join('\n'));
  await browser.close();
})();
