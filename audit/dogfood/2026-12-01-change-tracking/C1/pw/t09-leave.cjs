const L = require('./lib.cjs');
const log = (...a) => console.log(...a);
(async () => {
  const { browser, page, logs } = await L.open({ query: process.env.Q || '' });
  const rowVals = (id, keys) => page.evaluate(([id, keys]) => { const r = window.__app.getRows().find((r) => r.id === id); return keys.map((k) => r[k]); }, [id, keys]);
  await L.typeInto(page, 'P-00002', 'stock', '1');
  await L.typeInto(page, 'P-00003', 'price', '2');
  await page.getByRole('tab', { name: '仕入先' }).click(); await page.waitForTimeout(400);
  log('1) modal visible', await page.getByRole('dialog').isVisible(), await page.getByRole('dialog').innerText());
  await L.shot(page, '09-modal');
  await page.locator('[data-testid=modal-stay]').click(); await page.waitForTimeout(400);
  await L.checkMarks(page, '1) stayed');
  log('1) focus after stay', await page.evaluate(() => document.activeElement?.className + ' ' + document.activeElement?.tagName));
  // Ctrl+Z が効くか(モーダルの後)
  // 2) keep → 戻る
  await page.getByRole('tab', { name: '仕入先' }).click(); await page.waitForTimeout(400);
  await page.locator('[data-testid=modal-keep]').click(); await page.waitForTimeout(400);
  log('2) tab now', await page.getByRole('tab', { selected: true }).innerText(), 'cells in DOM', await page.locator('.ssg-body-cell').count());
  await page.getByRole('tab', { name: '商品' }).click(); await page.waitForSelector('.ssg-body-cell'); await page.waitForTimeout(400);
  await L.checkMarks(page, '2) back after keep');
  log('2) values', await rowVals('P-00002', ['stock']), await rowVals('P-00003', ['price']), 'save enabled', await page.locator('[data-testid=save]').isEnabled(), 'tab badge', await page.getByRole('tab', { name: /商品/ }).innerText());
  // 3) leave without saving
  await L.typeInto(page, 'P-00004', 'stock', '9');
  await page.getByRole('tab', { name: '設定' }).click(); await page.waitForTimeout(400);
  await page.locator('[data-testid=modal-leave]').click(); await page.waitForTimeout(400);
  log('3) values after leave', await rowVals('P-00004', ['stock']), await rowVals('P-00002', ['stock']));
  await page.getByRole('tab', { name: '商品' }).click(); await page.waitForSelector('.ssg-body-cell'); await page.waitForTimeout(400);
  await L.checkMarks(page, '3) back after leave');
  // 4) beforeunload
  await L.typeInto(page, 'P-00005', 'stock', '9');
  await page.close({ runBeforeUnload: true }); await new Promise((r) => setTimeout(r, 800));
  log(logs.filter((l) => l.includes('dialog')));
  await browser.close();
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('React DevTools')).join('\n'));
})();
