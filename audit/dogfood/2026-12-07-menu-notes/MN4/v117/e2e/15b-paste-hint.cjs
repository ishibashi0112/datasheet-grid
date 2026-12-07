const { chromium } = require('playwright');
const { cellCenter, waitLoaded, clickMenu, BASE } = require('./lib.cjs');
const cellText = (page, rowKey, colKey) => page.evaluate(([r, c]) => document.querySelector(`[role="row"][data-row-key="${r}"] [data-ssg-col-key="${c}"]`)?.textContent, [String(rowKey), colKey]);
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
  // 別のセルを選んでおく
  let c = await cellCenter(page, 10, 'name');
  await page.mouse.click(c.x, c.y);
  await page.evaluate(() => navigator.clipboard.writeText('貼る文字'));
  c = await cellCenter(page, 3, 'kana');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await clickMenu(page, '貼り付け');
  await page.waitForTimeout(300);
  console.log('案内:', await page.evaluate(() => document.querySelector('.ssg-grid-notice')?.textContent), ' active:', JSON.stringify(await page.evaluate(() => window.__app.gridRef.current.getActiveCell())));
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(400);
  console.log('Ctrl+V の後: (3,kana)=', await cellText(page, 3, 'kana'), ' (10,name)=', await cellText(page, 10, 'name'));
  console.log('writes:', JSON.stringify(await page.evaluate(() => window.__app.serverLog.filter((e) => e.type === 'updateRows').map((e) => e.updates))));
  await browser.close();
})();
