const { openMin, cell, val } = require('./minlib.cjs');
(async () => {
  const { browser, page, logs } = await openMin('cand', 'dtpaste');
  for (const [col, t] of [['day', '12/5/2026'], ['at', '12/5/2026'], ['at', '12/5/2026 9:30'], ['at', '2026/12/5 9:30']]) {
    await page.evaluate((t) => navigator.clipboard.writeText(t), t);
    await page.click(cell(1, col));
    await page.keyboard.press('Control+v');
    await page.waitForTimeout(200);
    const cls = await page.evaluate((col) => document.querySelector(`[data-row-key="1"] [data-ssg-col-key="${col}"]`).className, col);
    console.log(`paste ${col} "${t}" -> ${JSON.stringify(await val(page, 1, col))} invalid=${cls.includes('invalid')}`);
  }
  // editor reading of the same text
  await page.click(cell(1, 'at'));
  await page.keyboard.type('12/5/2026 9:30');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  console.log('typed at "12/5/2026 9:30" ->', JSON.stringify(await val(page, 1, 'at')));
  console.log(logs.filter((l) => !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
