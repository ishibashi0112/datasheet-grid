const { open, filterInput } = require('../pw/lib.cjs');
(async () => {
  const { browser, page } = await open(process.argv[2] || '');
  const out = [];
  for (const [label, delay] of [['速く(40ms)', 40], ['ふつう(150ms)', 150], ['ゆっくり(400ms)', 400]]) {
    await page.evaluate(() => { window.__grid.applyState({ filters: { columnFilters: {} } }); });
    await page.waitForTimeout(400);
    const n0 = await page.evaluate(() => window.__filtersLog.length);
    const inp = await filterInput(page, 'content');
    await inp.click();
    await page.keyboard.type('レジ3番', { delay });
    await page.waitForTimeout(600);
    const logs = await page.evaluate((n0) => window.__filtersLog.slice(n0).map((f) => f.columnFilters.content?.condition?.value ?? '(なし)'), n0);
    out.push(`${label}: onFiltersChange ${logs.length} 回 ${JSON.stringify(logs)}`);
    await page.locator('#memo').click();
  }
  console.log(out.join('\n'));
  await browser.close();
})();
