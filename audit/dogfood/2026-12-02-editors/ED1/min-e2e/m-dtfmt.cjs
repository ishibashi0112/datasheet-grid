const { openMin, cell, val } = require('./minlib.cjs');
(async () => {
  const { browser, page, logs } = await openMin('cand', 'dtfmt');
  for (const c of ['at', 'at2']) {
    const text = await page.evaluate((c) => document.querySelector(`[data-row-key="1"] [data-ssg-col-key="${c}"]`).textContent, c);
    await page.click(cell(1, c)); await page.keyboard.press('Control+c'); await page.waitForTimeout(100);
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    await page.keyboard.press('F2'); await page.waitForTimeout(150);
    const ed = await page.evaluate(() => document.querySelector('.ssg-cell-editor input')?.value);
    await page.keyboard.press('Escape');
    const csv = await page.evaluate(() => window.__min.grid().exportCsv());
    console.log(`${c}: cell=${JSON.stringify(text)} copy=${JSON.stringify(clip)} editor=${JSON.stringify(ed)}`);
    if (c === 'at2') console.log('csv=', JSON.stringify(csv));
  }
  // paste copy back
  await page.click(cell(1, 'at')); await page.keyboard.press('Control+c');
  await page.click(cell(1, 'at2')); await page.keyboard.press('Control+v'); await page.waitForTimeout(150);
  console.log('paste at copy -> at2', JSON.stringify(await val(page, 1, 'at2')));
  // global filter on display text of formatted column
  await page.fill('.ssg-root input[type="search"], .ssg-root input[placeholder]', '12/02 16:30');
  await page.waitForTimeout(600);
  console.log('global "12/02 16:30" rows:', await page.evaluate(() => window.__min.grid().getExportData().rows.length));
  await page.fill('.ssg-root input[type="search"], .ssg-root input[placeholder]', '2026-12-02 16:30');
  await page.waitForTimeout(600);
  console.log('global "2026-12-02 16:30" rows:', await page.evaluate(() => window.__min.grid().getExportData().rows.length));
  console.log(logs.filter((l) => !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
