const { openMin, cell, val } = require('./minlib.cjs');
(async () => {
  for (const v of ['110', 'cand']) {
    const { browser, page, logs } = await openMin(v, 'selectmissing');
    await page.click(cell(1, 'kind'));
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    const hl = await page.evaluate(() => document.querySelector('.ssg-select-editor-option--highlighted')?.textContent ?? null);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(200);
    console.log(v, 'highlight on open=', hl, '-> value after Enter=', await val(page, 1, 'kind'));
    console.log(logs.filter((l) => !l.includes('DevTools')).join('\n'));
    await browser.close();
  }
})();
