const L = require('./lib.cjs');
const log = (...a) => console.log(...a);
(async () => {
  const { browser, page, logs } = await L.open({ query: process.env.Q || '' });
  const rowVals = (id, keys) => page.evaluate(([id, keys]) => { const r = window.__app.getRows().find((r) => r.id === id); return keys.map((k) => r[k]); }, [id, keys]);
  await L.typeInto(page, 'P-00002', 'stock', '1');
  await L.typeInto(page, 'P-00003', 'price', '2');
  await page.evaluate(() => {
    window.__server.touchServerRow('P-00002', { name: '他人が変更した品名' });
    window.__server.touchServerRow('P-00003', { price: 777 });
    window.__server.touchServerRow('P-00004', { stock: 0 });
  });
  await page.locator('[data-testid=reload]').click(); await page.waitForTimeout(700);
  log('P-00002', await rowVals('P-00002', ['name', 'stock']), 'P-00003', await rowVals('P-00003', ['price']), 'P-00004', await rowVals('P-00004', ['stock']));
  await L.checkMarks(page, 'after reload');
  log(JSON.stringify((await L.changes(page)).rows.map((r) => [r.k, r.cols, r.cols.map((k) => [r.row[k], r.original[k]])])));
  log('undo enabled after reload', await page.locator('[data-testid=undo]').isEnabled());
  await L.clickCell(page, 'P-00010', 'name');
  await page.keyboard.press('Control+z'); await page.waitForTimeout(200);
  log('after ctrl+z', await rowVals('P-00002', ['name', 'stock']), await rowVals('P-00003', ['price']), await rowVals('P-00004', ['stock']));
  await L.checkMarks(page, 'after ctrl+z');
  await browser.close();
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('React DevTools')).join('\n'));
})();
