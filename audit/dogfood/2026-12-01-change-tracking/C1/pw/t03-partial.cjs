const L = require('./lib.cjs');
const log = (...a) => console.log(...a);
(async () => {
  const { browser, page, logs } = await L.open({ query: process.env.Q || '' });
  await L.setMode(page, 'partial', 3000);
  for (const [i, k] of ['P-00002', 'P-00003', 'P-00004', 'P-00005'].entries()) await L.typeInto(page, k, 'price', String(1000 + i));
  await page.locator('[data-testid=save]').click();
  await page.waitForTimeout(200);
  await L.typeInto(page, 'P-00002', 'stock', '11'); // 成功する行の、送っていない列
  await L.typeInto(page, 'P-00003', 'stock', '12'); // 失敗する行の、送っていない列
  await L.typeInto(page, 'P-00004', 'price', '5555'); // 成功する行の、送った列を打ち直す
  await page.waitForTimeout(3200);
  await L.checkMarks(page, 'after partial');
  const c = await L.changes(page);
  log('changes', JSON.stringify(c.rows.map((r) => [r.k, r.cols, r.cols.map((k) => r.row[k])])));
  log('server', JSON.stringify(await page.evaluate(() => ['P-00002', 'P-00003', 'P-00004', 'P-00005'].map((id) => { const r = window.__server.getServerRow(id); return [id, r.price, r.stock]; }))));
  log('notes', (await page.locator('.mantine-Notification-root').allInnerTexts()).map((t) => t.replace(/\n/g, ' | ')));
  log('cells', await L.cellText(page, 'P-00002', 'stock'), await L.cellText(page, 'P-00004', 'price'));
  await L.shot(page, '03-partial' + (process.env.TAG || ''), { clip: { x: 0, y: 0, width: 1500, height: 900 } });
  await browser.close();
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('React DevTools')).join('\n'));
})();
