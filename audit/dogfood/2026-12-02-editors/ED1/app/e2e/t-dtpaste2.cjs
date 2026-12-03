const { open, rowVal, clickCell } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open();
  const out = [];
  const wk = '2026-11-02-E1002';
  for (const [col, t] of [['day', '12/5/2026'], ['day', '4/11/2026'], ['approvedAt', '12/5/2026'], ['approvedAt', '4/11/2026 9:30'], ['approvedAt', '4/11/2026T09:30'], ['approvedAt', '2026/4/11 9:30'], ['approvedAt', '2026/04/11 9:30:00']]) {
    await page.evaluate((t) => navigator.clipboard.writeText(t), t);
    await clickCell(page, wk, col);
    await page.keyboard.press('Control+v');
    await page.waitForTimeout(200);
    const cls = await page.evaluate(([k, c]) => document.querySelector(`[data-row-key="${k}"] [data-ssg-col-key="${c}"]`)?.className, [wk, col]);
    out.push(`paste ${col} "${t}" -> ${JSON.stringify(await rowVal(page, wk, col))} invalidMark=${cls.includes('invalid')}`);
  }
  console.log(out.join('\n'));
  await browser.close();
})();
