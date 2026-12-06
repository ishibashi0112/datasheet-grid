const L = require('./lib.cjs');
(async () => {
  const { browser, page } = await L.open(process.argv[2], 'diff');
  await page.waitForTimeout(1200);
  const seq = [];
  for (let i = 0; i < 6; i++) {
    const r = await page.evaluate(() => window.__h.diff.goToNextChange());
    await page.waitForTimeout(250);
    seq.push(['next', r, await page.evaluate(() => window.__h.diff.getActiveCell())]);
  }
  for (let i = 0; i < 3; i++) {
    const r = await page.evaluate(() => window.__h.diff.goToPrevChange());
    await page.waitForTimeout(250);
    seq.push(['prev', r, await page.evaluate(() => window.__h.diff.getActiveCell())]);
  }
  console.log(JSON.stringify(seq));
  // ボタンで
  await page.locator('.toolbar').getByRole('button', { name: '次の変更' }).click();
  await page.waitForTimeout(250);
  console.log('btn next', JSON.stringify(await page.evaluate(() => window.__h.diff.getActiveCell())), await page.evaluate(() => document.activeElement?.className));
  await browser.close();
})();
