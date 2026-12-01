// 出荷計画に 5,000 行 × 20 列を貼った後の getChanges / markChangesSaved(changes) / revertChanges([1 行])
const L = require('./lib.cjs');
const { launch, cell, mod, installProbe, waitRowsCommit, rowsCount } = L;
(async () => {
  const { browser, page } = await launch(`http://localhost:5626/?table=plan&track=1`);
  await installProbe(page);
  await page.evaluate(() => navigator.clipboard.writeText(Array.from({ length: 5000 }, (_, r) => Array.from({ length: 20 }, (_, i) => 30 + ((i + r) % 40)).join('\t')).join('\n')));
  await cell(page, 'P-00001', 'd003').click();
  let c = await rowsCount(page);
  await page.keyboard.press(`${mod}+v`);
  console.log('paste 100k', JSON.stringify(await waitRowsCommit(page, c)));
  await page.waitForTimeout(800);
  const r = await page.evaluate(() => {
    const g = window.__c6.grid; const o = {};
    let s = performance.now(); const ch = g.getChanges(); o.getChanges = Math.round(performance.now() - s); o.cells = ch.cellCount;
    s = performance.now(); g.revertChanges(['P-00010']); o.revertOneRow = Math.round(performance.now() - s);
    s = performance.now(); g.markChangesSaved(ch); o.markChangesSaved = Math.round(performance.now() - s);
    return o;
  });
  await page.waitForTimeout(500);
  console.log(JSON.stringify(r), JSON.stringify(await page.evaluate(() => window.__c6.summary)));
  await browser.close();
})();
