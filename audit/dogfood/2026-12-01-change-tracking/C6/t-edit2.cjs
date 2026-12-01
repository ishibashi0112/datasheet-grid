// 未保存が多い(10 万行)ときの 1 セルの編集の確定。引数: track extra rowsToPaste
const L = require('./lib.cjs');
const { launch, cell, mod, installProbe, waitRowsCommit, rowsCount, median } = L;
const track = process.argv[2] ?? '1', extra = process.argv[3] ?? '', nPaste = +(process.argv[4] ?? 100000);
(async () => {
  const { browser, page, logs } = await launch(`http://localhost:5626/?track=${track}${extra}`);
  await installProbe(page);
  await page.waitForTimeout(1000);
  if (nPaste > 0) {
    await page.evaluate((n) => navigator.clipboard.writeText(Array.from({ length: n }, (_, i) => `東 ${i % 97}号`).join('\n')), nPaste);
    await cell(page, 1000000, 'staff').click();
    const c0 = await rowsCount(page);
    await page.keyboard.press(`${mod}+v`);
    const p = await waitRowsCommit(page, c0);
    console.log('paste', nPaste, JSON.stringify(p), JSON.stringify(await page.evaluate(() => window.__c6.summary)));
    await page.waitForTimeout(1000);
  }
  const res = [];
  for (let i = 0; i < 7; i++) {
    await cell(page, 1000002 + i, 'qty').click();
    await page.keyboard.type(String(300 + i));
    const c = await rowsCount(page);
    await page.keyboard.press('Enter');
    res.push(await waitRowsCommit(page, c));
    await page.waitForTimeout(250);
  }
  console.log('edits', JSON.stringify(res.map((r) => r.toPaint)));
  console.log('median toRowsChange', median(res.map((r) => r.toRowsChange)), 'toCommit', median(res.map((r) => r.toCommit)), 'toPaint', median(res.map((r) => r.toPaint)));
  if (logs.length) console.log(logs.join('\n'));
  await browser.close();
})();
