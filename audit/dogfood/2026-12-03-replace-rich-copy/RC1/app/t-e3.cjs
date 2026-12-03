const h = require('./h.cjs');
(async () => {
  const { browser, page, logs } = await h.open();
  await h.clickCell(page, 'SO-26-00002', 'item');
  await page.keyboard.press('Control+a'); await page.waitForTimeout(200);
  let t = Date.now();
  await page.keyboard.press('Control+c'); await page.waitForTimeout(500);
  let c = await h.readClip(page);
  console.log('全選択(2000×11=22000 セル):', Object.keys(c), 'TSV 行数', c['text/plain'].split('\n').length, '先頭', JSON.stringify(c['text/plain'].slice(0, 60)));
  // 列全体(取引先の見出しを押す)= 2000 セル
  await page.locator('[role=columnheader]', { hasText: '取引先' }).first().click(); await page.waitForTimeout(200);
  await page.locator('[role=columnheader]', { hasText: '備考' }).first().click({ modifiers: ['Shift'] }).catch(() => {});
  await page.keyboard.press('Control+c'); await page.waitForTimeout(800);
  c = await h.readClip(page);
  console.log('取引先〜備考の列:', Object.keys(c), 'TSV 行数', c['text/plain'].split('\n').length, 'HTML の大きさ', c['text/html'] ? (c['text/html'].length / 1024).toFixed(0) + 'KB' : '-');
  console.log(logs);
  await browser.close();
})();
