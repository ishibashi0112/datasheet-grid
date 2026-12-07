const { open, cellCenter, waitLoaded, clickMenu } = require('./lib.cjs');
const cellText = (page, rowKey, colKey) => page.evaluate(([r, c]) => document.querySelector(`[role="row"][data-row-key="${r}"] [data-ssg-col-key="${c}"]`)?.textContent, [String(rowKey), colKey]);
(async () => {
  const { browser, page, logs } = await open();
  await waitLoaded(page);
  await page.waitForTimeout(800);
  let c = await cellCenter(page, 4, 'kana');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await clickMenu(page, '切り取り');
  await page.evaluate(() => { window.__app.serverControls.forceFailNextWrite = 1; window.__app.serverControls.writeDelay = 700; });
  c = await cellCenter(page, 8, 'kana');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await clickMenu(page, '貼り付け');
  await page.waitForTimeout(150);
  console.log('保存中: 元', await cellText(page, 4, 'kana'), ' 先', await cellText(page, 8, 'kana'));
  await page.waitForTimeout(1200);
  console.log('失敗の後: 元', await cellText(page, 4, 'kana'), ' 先', await cellText(page, 8, 'kana'), ' cut overlay?', await page.evaluate(() => !!document.querySelector('.ssg-copy-range-overlay')));
  console.log('bar:', await page.evaluate(() => [...document.querySelectorAll('[role="alert"], [role="status"]')].map((e) => e.textContent.trim()).filter(Boolean)));
  await page.screenshot({ path: '/tmp/dogfood-mn/MN4/shots/19-cut-fail.png' });
  // もう一度貼る
  await page.evaluate(() => { window.__app.serverControls.writeDelay = null; });
  c = await cellCenter(page, 9, 'kana');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await clickMenu(page, '貼り付け');
  await page.waitForTimeout(1200);
  console.log('もう一度貼る: 元', await cellText(page, 4, 'kana'), ' 先 9', await cellText(page, 9, 'kana'), JSON.stringify(await page.evaluate(() => window.__app.serverLog.filter((e) => e.type === 'updateRows').at(-1)?.updates.map((u) => [u.rowKey, u.changes.map((c) => c.newValue)]))));
  console.log(logs.join('\n'));
  await browser.close();
})();
