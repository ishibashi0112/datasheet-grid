const { chromium } = require('playwright');
const { cellCenter, waitLoaded, clickMenu, BASE } = require('./lib.cjs');
(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  await context.grantPermissions(['clipboard-write'], { origin: BASE.replace(/\/$/, '') });
  const page = await context.newPage();
  await page.goto(BASE);
  await page.waitForSelector('[role="grid"]');
  await page.evaluate(() => { window.__app.serverControls.failRate = 0; });
  await waitLoaded(page);
  await page.waitForTimeout(800);
  let c = await cellCenter(page, 10, 'name');
  await page.mouse.click(c.x, c.y);
  await page.evaluate(() => navigator.clipboard.writeText('貼る文字'));
  // マウスのホイールで下へ流す
  await page.mouse.move(700, 500);
  for (let i = 0; i < 10; i++) { await page.mouse.wheel(0, 1500); await page.waitForTimeout(50); }
  await page.waitForTimeout(1500); await waitLoaded(page);
  const key = await page.evaluate(() => document.elementFromPoint(450, 450)?.closest('[role="row"]')?.getAttribute('data-row-key'));
  c = await cellCenter(page, key, 'kana');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await clickMenu(page, '貼り付け');
  await page.waitForTimeout(300);
  console.log('右クリックした行', key, ' 案内:', await page.evaluate(() => document.querySelector('.ssg-grid-notice')?.textContent));
  await page.screenshot({ path: '/tmp/dogfood-mn/MN4/shots/15c-before-ctrlv.png' });
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(1500);
  console.log('Ctrl+V の後 updateRows:', JSON.stringify(await page.evaluate(() => window.__app.serverLog.filter((e) => e.type === 'updateRows').map((e) => e.updates))));
  console.log('表示の範囲:', JSON.stringify(await page.evaluate(() => window.__app.gridRef.current.getVisibleRowRange())));
  await page.screenshot({ path: '/tmp/dogfood-mn/MN4/shots/15c-after-ctrlv.png' });
  await browser.close();
})();
