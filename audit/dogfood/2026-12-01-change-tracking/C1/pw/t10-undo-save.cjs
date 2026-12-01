const L = require('./lib.cjs');
const log = (...a) => console.log(...a);
(async () => {
  const { browser, page, logs } = await L.open({ query: process.env.Q || '' });
  const rowVals = (id, keys) => page.evaluate(([id, keys]) => { const r = window.__app.getRows().find((r) => r.id === id); return keys.map((k) => r[k]); }, [id, keys]);
  await L.setMode(page, 'ok', 1500);
  // a) 保存の後に Ctrl+Z / Ctrl+Y
  await L.typeInto(page, 'P-00002', 'stock', '1');
  await page.locator('[data-testid=save]').click(); await page.waitForTimeout(1800);
  await L.checkMarks(page, 'a) saved');
  log('a) undo enabled', await page.locator('[data-testid=undo]').isEnabled());
  await L.clickCell(page, 'P-00002', 'name');
  await page.keyboard.press('Control+z'); await page.waitForTimeout(200);
  log('a) after undo', await rowVals('P-00002', ['stock']));
  await L.checkMarks(page, 'a) undo after save');
  await page.keyboard.press('Control+y'); await page.waitForTimeout(200);
  log('a) after redo', await rowVals('P-00002', ['stock']));
  await L.checkMarks(page, 'a) redo after save');
  // b) 送った後に Ctrl+Z
  await L.typeInto(page, 'P-00003', 'stock', '5');
  await page.locator('[data-testid=save]').click(); await page.waitForTimeout(200);
  await L.clickCell(page, 'P-00003', 'name');
  await page.keyboard.press('Control+z'); await page.waitForTimeout(200);
  log('b) during wait', await rowVals('P-00003', ['stock']));
  await page.waitForTimeout(1700);
  log('b) after save done', await rowVals('P-00003', ['stock']), 'server', await page.evaluate(() => window.__server.getServerRow('P-00003').stock));
  await L.checkMarks(page, 'b) undo during wait');
  log('b) changes', JSON.stringify((await L.changes(page)).rows.map((r) => [r.k, r.cols, r.cols.map((k) => [r.row[k], r.original[k]])])));
  await browser.close();
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('React DevTools')).join('\n'));
})();
