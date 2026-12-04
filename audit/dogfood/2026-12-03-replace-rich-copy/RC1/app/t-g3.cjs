const h = require('./h.cjs');
(async () => {
  const { browser, page, logs } = await h.open();
  const log = (...a) => console.log(a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' '));
  const viewOrder = () => page.evaluate(() => window.__rc1.grid().getState ? null : null);
  await page.locator('[role=columnheader]', { hasText: '取引先' }).first().click({ modifiers: ['Shift'] }); await page.waitForTimeout(500);
  const rb = await h.rows(page);
  await h.clickCell(page, await page.evaluate(() => document.querySelector('.ssg-body-row[data-pane=center][data-row-index="0"]').dataset.rowKey), 'item');
  await h.openReplace(page, '(株)青葉', '株式会社青葉');
  const s0 = await h.findState(page);
  log('並べ替え中 当たり:', s0);
  const seq = [];
  for (let i = 0; i < 5; i++) { const s = await h.findState(page); seq.push(s.act + ' ' + s.count + ' viewIdx=' + await page.evaluate((k) => window.__rc1.grid().getViewRowIndex(k), s.act.split(':')[0])); await page.keyboard.press('Enter'); await page.waitForTimeout(300); }
  log('Enter 5 回:', seq);
  const d = h.diff(rb, await h.rows(page));
  log('差分:', d);
  // 置換された行の今のビュー位置
  for (const s of d) { const k = s.slice(0, 11); log(k, 'viewIdx', await page.evaluate((k) => window.__rc1.grid().getViewRowIndex(k), k)); }
  log('logs', logs);
  await browser.close();
})();
