const L = require('./lib.cjs');
const { launch, cell, mod, installProbe, waitRowsCommit, rowsCount } = L;
(async () => {
  const { browser, page, logs } = await launch(`http://localhost:5626/?table=plan&track=1`);
  await installProbe(page);
  await page.evaluate(() => navigator.clipboard.writeText(Array.from({ length: 20 }, (_, i) => 40 + i).join('\t')));
  await cell(page, 'P-00001', 'd003').click();
  await page.keyboard.press(`${mod}+ArrowRight`);
  for (let i = 0; i < 55; i++) await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(300);
  console.log('active', JSON.stringify(await page.evaluate(() => window.__c6.grid.getActiveCell())));
  let c = await rowsCount(page);
  await page.keyboard.press(`${mod}+v`);
  console.log(JSON.stringify(await waitRowsCommit(page, c)));

  await page.waitForTimeout(300);
  console.log('sel', JSON.stringify(await page.evaluate(() => window.__c6.grid.getSelection())));
  const fh = page.locator('.ssg-fill-handle');
  // フィルハンドルが見えるまで横へホイール
  for (let i = 0; i < 30; i++) { const bb = await fh.boundingBox(); if (bb && bb.x < 1300) break; await page.mouse.move(800, 400); await page.mouse.wheel(150, 0); await page.waitForTimeout(80); }
  await page.waitForTimeout(300);
  console.log('fh count', await fh.count(), await fh.isVisible().catch(() => 'x'), JSON.stringify(await fh.boundingBox().catch(() => null)));
  await page.screenshot({ path: 'shots/fill-dbg-1.png' });
  const b = await fh.boundingBox();
  c = await rowsCount(page);
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.waitForTimeout(200);
  await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2);
  await page.waitForTimeout(3000);
  console.log('rows changes', c, await rowsCount(page), JSON.stringify(await page.evaluate(() => window.__c6.summary)));
  await page.screenshot({ path: 'shots/fill-dbg-2.png' });
  console.log(logs.join('\n'));
  await browser.close();
})();
