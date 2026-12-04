const { open, sleep } = require('./lib.cjs');
const J = (x) => JSON.stringify(x);
(async () => {
  const { browser, page, logs } = await open('http://localhost:5682/');
  await page.evaluate(() => { window.__server.readFail = 'never'; window.__server.writeFail = 'never'; });
  await sleep(800);
  await page.evaluate(() => {
    window.__ctrl = new AbortController();
    window.__res = 'pending';
    window.__app.agentTools.execute('orders_set_cells', { edits: [{ rowKey: 1, column: 'memo', value: 'after abort' }] }, { signal: window.__ctrl.signal })
      .then((r) => { window.__res = r; }, (e) => { window.__res = 'THROW ' + e.name; });
  });
  await page.locator('[data-testid=confirm-summary]').waitFor({ state: 'visible' });
  await page.evaluate(() => window.__ctrl.abort());
  await sleep(300);
  console.log('after abort (modal still open?)', await page.locator('[data-testid=confirm-summary]').isVisible(), J(await page.evaluate(() => window.__res)));
  await page.click('[data-testid=confirm-ok]');
  await sleep(1200);
  console.log('after user clicked OK', J(await page.evaluate(() => window.__res)), 'server memo', J(await page.evaluate(() => window.__server.peek(1).memo)), 'updates', await page.evaluate(() => window.__updates.length));
  await browser.close();
})();
