const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({});
  const rowVals = (id, keys) => page.evaluate(([id, keys]) => { const r = window.__app.getRows().find((r) => r.id === id); return keys.map((k) => r[k]); }, [id, keys]);
  await L.typeInto(page, 'P-00002', 'stock', '1');
  await L.typeInto(page, 'P-00003', 'stock', '2');
  const gf = page.locator('.ssg-root input').first();
  await gf.click(); await page.keyboard.type('切削油'); await page.waitForTimeout(800);
  console.log('visible has P-00002', (await L.visibleRowKeys(page)).includes('P-00002'), 'P-00003', (await L.visibleRowKeys(page)).includes('P-00003'));
  // 範囲(在庫の列の全体)を選んで取り消す: 隠れた行は?
  await L.clickCell(page, 'P-00003', 'stock', { button: 'right' }); await page.waitForTimeout(200);
  console.log('menu', await page.locator('.ssg-menu-panel [role=menuitem]').allInnerTexts());
  await page.keyboard.press('Escape');
  await page.locator('[data-testid=revert-all]').click(); await page.waitForTimeout(300);
  console.log('after revert all while filtered', await rowVals('P-00002', ['stock']), await rowVals('P-00003', ['stock']), (await L.changes(page)).rowCount);
  await page.keyboard.press('Control+z'); await page.waitForTimeout(200);
  console.log('focus', await page.evaluate(() => document.activeElement?.tagName + ' ' + document.activeElement?.className));
  await page.locator('[data-testid=undo]').click(); await page.waitForTimeout(200);
  console.log('after undo', await rowVals('P-00002', ['stock']), await rowVals('P-00003', ['stock']), (await L.changes(page)).rowCount);
  await L.checkMarks(page, 'end');
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('React DevTools')).join('\n'));
  await browser.close();
})();
