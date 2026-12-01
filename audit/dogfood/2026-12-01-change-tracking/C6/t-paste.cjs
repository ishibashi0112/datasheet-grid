// 1 万セル(1,000 行 × 10 列)の貼り付けの時間。引数: track extra
const L = require('./lib.cjs');
const { launch, cell, mod, installProbe, waitRowsCommit, rowsCount } = L;
const track = process.argv[2], extra = process.argv[3] ?? '';
(async () => {
  const out = [];
  for (let k = 0; k < 2; k++) {
    const { browser, page } = await launch(`http://localhost:5626/?track=${track}${extra}`);
    await installProbe(page);
    await page.waitForTimeout(800);
    for (let j = 0; j < 2; j++) {
      await page.evaluate((j) => navigator.clipboard.writeText(Array.from({ length: 1000 }, (_, i) => [100 + i + j, 10 + i, 1, 5, 2, 3, 7, 1.5, `L-${9000 + i}`, '高'].join('\t')).join('\n')), j);
      await cell(page, 1000000 + j * 1000, 'cost').scrollIntoViewIfNeeded();
      await cell(page, 1000000 + j * 1000, 'cost').click();
      const c = await rowsCount(page);
      await page.keyboard.press(`${mod}+v`);
      out.push((await waitRowsCommit(page, c)).toPaint);
      await page.waitForTimeout(800);
      await page.evaluate(() => window.__c6.grid.scrollToRow(1000, { align: 'start' }));
      await page.waitForTimeout(500);
    }
    await browser.close();
  }
  console.log(`track=${track} ${extra}`, JSON.stringify(out));
})();
