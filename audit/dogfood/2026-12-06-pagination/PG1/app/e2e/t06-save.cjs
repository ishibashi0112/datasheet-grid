const { open, waitLoaded, pageInfo, cellBox, visibleCell, SHOTS } = require('./lib.cjs');
const edit = async (page, id, col, text) => { const b = await visibleCell(page, id, col); await page.mouse.click(b.x, b.y); await page.keyboard.type(text); await page.keyboard.press('Enter'); await page.waitForTimeout(150); };
const info = (page) => page.evaluate(() => ({ saves: window.__pg1.serverLog.saves.map((s) => ({ ok: s.ok, payload: s.payload.map((p) => p.id + ':' + JSON.stringify(p.changes)) })), changes: window.__pg1.grid.current.getChanges().rows.map((r) => r.rowKey + ':' + r.columnKeys.join('|')), msg: document.querySelector('[data-testid="message"]')?.textContent, unsavedChip: document.querySelector('.ssg-bar-chip--unsaved')?.textContent }));
(async () => {
  const { browser, page, logs } = await open();
  await page.goto('http://localhost:5681/?page=2&size=50');
  await waitLoaded(page);
  await edit(page, 'JO-00055', 'qty', '10');
  await edit(page, 'JO-00060', 'memo', 'call back');
  await page.click('.ssg-pager--bar .ssg-pager-button--next');
  await page.waitForTimeout(200);
  await edit(page, 'JO-00120', 'unitPrice', '999');
  console.log('before save', JSON.stringify(await info(page)));
  // 保存 → 待つ間に別のセルを直す
  await page.getByRole('button', { name: /保存/ }).click();
  await page.waitForTimeout(150);
  await edit(page, 'JO-00121', 'memo', 'during save');
  await edit(page, 'JO-00120', 'unitPrice', '1000');
  await page.waitForTimeout(900);
  console.log('after save1', JSON.stringify(await info(page)));
  // 失敗
  await page.evaluate(() => window.__pg1.failNextSave());
  await page.getByRole('button', { name: /保存/ }).click();
  await page.waitForTimeout(900);
  console.log('after fail', JSON.stringify(await info(page)));
  await page.screenshot({ path: SHOTS + '11-save-failed.png' });
  await page.getByRole('button', { name: /保存/ }).click();
  await page.waitForTimeout(900);
  console.log('after save3', JSON.stringify(await info(page)));
  // 合計行の集計
  const tot = await page.evaluate(() => {
    const rows = window.__pg1.getRows();
    const sumQty = rows.reduce((s, r) => s + (r.qty ?? 0), 0);
    const sumAmt = rows.reduce((s, r) => s + (r.qty ?? 0) * (r.unitPrice ?? 0), 0);
    const cells = [...document.querySelectorAll('.ssg-total-row .ssg-total-cell')].map((c) => (c.getAttribute('data-ssg-col-key') || '') + '=' + c.textContent);
    return { sumQty, sumAmt, cells };
  });
  console.log('total row', JSON.stringify(tot));
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
