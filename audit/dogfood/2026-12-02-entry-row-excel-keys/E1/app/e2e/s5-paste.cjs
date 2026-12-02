// Excel から 10 行を入力行へ貼る
const L = require('./lib.cjs');
const { NEW } = L;
(async () => {
  const { browser, page, logs } = await L.open();
  const p = (...a) => console.log(...a);
  const lines = [];
  const custs = ['東京商事', '大阪工業', '名古屋精機', '札幌物産', '福岡電機', '横浜運輸', '神戸製作所', '京都織物', '仙台食品', '広島化成'];
  for (let i = 0; i < 10; i++) {
    lines.push([custs[i], '', `BLT-M${6 + (i % 3)}`, `六角ボルト ${i}`, String(10 * (i + 1)), '1,200', '', `2027/01/${String(10 + i)}`, i % 2 ? '手配中' : '受付', i === 3 ? '至急' : ''].join('\t'));
  }
  const tsv = lines.join('\r\n') + '\r\n';
  await page.evaluate((t) => navigator.clipboard.writeText(t), tsv);
  await page.click('[data-testid=add]'); await page.waitForTimeout(300);
  p('calls before', await page.evaluate(() => window.__app.createRowCalls.slice()));
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(600);
  const info = await L.rowsInfo(page);
  p('rows', info.length);
  const pasted = await page.evaluate(() => window.__app.rows().slice(-10).map((r) => [r.orderNo, r.customer, r.staff, r.productCode, r.productName, r.qty, r.unitPrice, r.dueDate, r.status, r.note].join('|')));
  p(pasted.join('\n'));
  p('calls after', await page.evaluate(() => window.__app.createRowCalls.slice()));
  p('active', JSON.stringify(await L.active(page)), 'newRow', JSON.stringify(await L.newRowState(page)));
  const c = await L.changes(page);
  p('changes counts', c.rowCount, c.cellCount, c.addedCount, c.removedCount, 'added keys == last 10?', JSON.stringify(c.added.map((a) => a.orderNo)));
  p('bar', await page.evaluate(() => document.querySelector('.ssg-bar--bottom')?.innerText.replace(/\s+/g, ' ')));
  await L.shot(page, '40-paste-10');
  // 元に戻す 1 回
  await page.keyboard.press('Control+z'); await page.waitForTimeout(400);
  p('after undo rows', (await L.rowsInfo(page)).length, JSON.stringify(await L.changes(page)).slice(0, 200));
  await page.keyboard.press('Control+y'); await page.waitForTimeout(400);
  p('after redo rows', (await L.rowsInfo(page)).length, 'added', (await L.changes(page)).addedCount);
  await L.shot(page, '41-paste-redo');
  // 入力行の 2 列目(品番)から 3 行 × 2 列を貼る
  await page.evaluate(() => navigator.clipboard.writeText('X-1\t品X1\r\nX-2\t品X2\r\nX-3\t品X3'));
  await page.click('[data-testid=add]'); await page.waitForTimeout(300);
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
  p('active before paste2', JSON.stringify(await L.active(page)));
  await page.keyboard.press('Control+v'); await page.waitForTimeout(500);
  const pasted2 = await page.evaluate(() => window.__app.rows().slice(-3).map((r) => [r.orderNo, r.customer, r.staff, r.productCode, r.productName, r.status].join('|')));
  p(pasted2.join('\n'));
  p('active after paste2', JSON.stringify(await L.active(page)), 'newRow', JSON.stringify(await L.newRowState(page)));
  // 下書きがあるときに貼る
  await page.keyboard.type('DRAFT'); await page.keyboard.press('Tab'); await page.waitForTimeout(200);
  p('draft state', JSON.stringify(await L.newRowState(page)), 'active', JSON.stringify(await L.active(page)));
  await page.evaluate(() => navigator.clipboard.writeText('品Y1\r\n品Y2'));
  await page.keyboard.press('Control+v'); await page.waitForTimeout(500);
  const pasted3 = await page.evaluate(() => window.__app.rows().slice(-3).map((r) => [r.orderNo, r.customer, r.productCode, r.productName].join('|')));
  p('after paste onto draft:\n' + pasted3.join('\n'));
  p('newRow', JSON.stringify(await L.newRowState(page)), 'calls', await page.evaluate(() => window.__app.createRowCalls.length));
  p(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
