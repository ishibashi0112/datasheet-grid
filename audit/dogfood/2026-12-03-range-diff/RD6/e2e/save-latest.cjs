// ガイドの Solid のタブの書き方(await の後に今の rows() を baseline へ)を React で真似たとき、待つ間の編集はどうなるか
const { chromium } = require('playwright');
const { sleep, attachLogs, dblCell, snapshot, takeLog } = require('./lib.cjs');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 800 }, reducedMotion: 'reduce' });
  const logs = [];
  attachLogs(page, logs);
  await page.goto('http://localhost:5676/?view=orders&diff=1&flow=latest');
  await page.waitForSelector('.ssg-body-row');
  await sleep(600);
  await dblCell(page, 'J-00002', 'note', 'orders');
  await page.keyboard.type('先に直した');
  await page.keyboard.press('Enter');
  await sleep(200);
  await takeLog(page);
  await page.click('[data-testid="save"]');
  await sleep(100);
  await dblCell(page, 'J-00003', 'note', 'orders');
  await page.keyboard.type('待つ間に直した');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('[data-testid="message"]')?.textContent?.includes('保存しました'), null, { timeout: 5000 });
  await sleep(500);
  const log = await takeLog(page);
  const payload = log.find((x) => x.kind === 'server:saveOrders')?.data;
  const s = await snapshot(page, 'orders');
  console.log(JSON.stringify({ sent: payload.update.map((u) => `${u.id}:${u.row.note}`), after: { rowCount: s.changes.rowCount, unsaved: s.unsavedCells }, j3: await page.evaluate(() => window.__rd6.handles.ordersApp.rows.find((x) => x.id === 'J-00003').note), logs }));
  await browser.close();
})();
