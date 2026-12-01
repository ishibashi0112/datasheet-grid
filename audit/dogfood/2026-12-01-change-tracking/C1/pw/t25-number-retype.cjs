const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({});
  const rowVals = (id, keys) => page.evaluate(([id, keys]) => { const r = window.__app.getRows().find((r) => r.id === id); return keys.map((k) => r[k]); }, [id, keys]);
  for (const t of ['9,853', '9853.0', '09853']) {
    await L.typeInto(page, 'P-00001', 'price', '1');
    await L.typeInto(page, 'P-00001', 'price', t);
    console.log(t, await rowVals('P-00001', ['price']), (await L.changes(page)).cellCount);
  }
  // 貼り付けで元の値(文字列)
  await L.typeInto(page, 'P-00001', 'price', '1');
  await L.clickCell(page, 'P-00001', 'price');
  await page.evaluate(() => navigator.clipboard.writeText('9,853'));
  await page.keyboard.press('Control+v'); await page.waitForTimeout(200);
  console.log('paste 9,853', await rowVals('P-00001', ['price']), (await L.changes(page)).cellCount);
  // 自分のセルをコピーして貼り直す
  await L.clickCell(page, 'P-00002', 'price'); await page.keyboard.press('Control+c'); await page.waitForTimeout(100);
  await page.keyboard.press('Control+v'); await page.waitForTimeout(200);
  console.log('copy-paste same cell', await rowVals('P-00002', ['price']), (await L.changes(page)).cellCount);
  // 仕入先(select)のコピーと貼り付け
  await L.clickCell(page, 'P-00003', 'supplierId'); await page.keyboard.press('Control+c'); await page.waitForTimeout(100);
  await page.keyboard.press('Control+v'); await page.waitForTimeout(200);
  console.log('copy-paste supplier same cell', await rowVals('P-00003', ['supplierId']), (await L.changes(page)).cellCount);
  // チェックボックスのコピーと貼り付け
  await L.clickCellEdge(page, 'P-00004', 'active'); await page.keyboard.press('Control+c'); await page.waitForTimeout(100);
  console.log('clipboard', JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())));
  await page.keyboard.press('Control+v'); await page.waitForTimeout(200);
  console.log('copy-paste checkbox same cell', await rowVals('P-00004', ['active']), (await L.changes(page)).cellCount);
  await L.checkMarks(page, 'end');
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('React DevTools')).join('\n'));
  await browser.close();
})();
