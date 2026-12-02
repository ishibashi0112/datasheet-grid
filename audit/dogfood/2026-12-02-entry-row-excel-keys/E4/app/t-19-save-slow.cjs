const { open, changes, active, rowsLen, focusInfo, SHOTS } = require('./t-common.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const k = page.keyboard;
  await page.evaluate(() => { window.__e4.server.settings.delayMs = 3000; window.__e4.server.settings.failEvery = 0; });
  const t0 = Date.now();
  const brief = async (l) => {
    const c = await changes(page);
    const status = await page.evaluate(() => document.querySelector('[data-testid=status]').textContent);
    console.log(`${String(Date.now() - t0).padStart(5)}ms ${l.padEnd(26)}`, `rows=${await rowsLen(page)} added=[${c.added.map((a) => a.row.date + '/' + (a.row.clockIn || '-')).join(', ')}] upd=[${c.rows.map((r) => r.key.slice(0, 12) + ':' + r.cols.join('+')).join(', ')}] removed=[${c.removed.map((r) => r.key).join(', ')}] status="${status}"`);
    return c;
  };
  const gotoNew = async () => { await k.press('Control+End'); await k.press('ArrowDown'); await k.press('Home'); };
  const clickCell = async (rowIndex1, col) => { await page.evaluate((i) => window.__e4.grid().scrollToRow(i, { align: 'center' }), rowIndex1 - 1); await page.waitForTimeout(100); await page.locator(`.ssg-body-row[aria-rowindex="${rowIndex1 + 1}"] .ssg-body-cell`).nth(col).click(); };
  await clickCell(1, 2); await k.type('9:5'); await k.press('Enter');
  await clickCell(3, 2); await k.press('Shift+ArrowDown'); await k.press('Shift+Space');
  await page.getByRole('button', { name: '選んだ行を消す' }).click();
  await page.locator('.ssg-shell').focus();
  await gotoNew();
  await k.type('2026-12-18'); await k.press('Tab'); await k.press('Tab'); await k.type('8:0'); await k.press('Enter');
  await k.press('Home'); await k.type('2026-12-19'); await k.press('Enter');
  await brief('before save (1st, fail)');
  // 失敗させる
  await page.evaluate(() => { window.__e4.server.settings.forceFail = true; });
  await page.getByRole('button', { name: '保存' }).click();
  await page.locator('.ssg-shell').focus();
  await gotoNew(); await k.type('2026-12-20'); await k.press('Enter'); // 待つ間
  await page.waitForTimeout(3300);
  await brief('after failed save');
  // 成功させる
  await page.evaluate(() => { window.__e4.server.settings.forceFail = false; });
  await page.getByRole('button', { name: '保存' }).click();
  await page.locator('.ssg-shell').focus();
  // 待つ間の操作
  await gotoNew(); await k.type('2026-12-21'); await k.press('Enter');
  // 送った足した行(2026-12-19)を消す
  await gotoNew(); await k.press('ArrowUp'); await k.press('ArrowUp'); await k.press('ArrowUp');
  console.log('  deleting', JSON.stringify(await page.evaluate(() => { const a = window.__e4.grid().getActiveCell(); return window.__e4.rows()[a.row].date; })));
  await k.press('Shift+Space');
  await page.getByRole('button', { name: '選んだ行を消す' }).click();
  // 送った削除を元に戻す(Ctrl+Z は最後の操作なので、ここでは送った更新のセル(行 1)を打ち直す)
  await clickCell(1, 2); await k.type('09:30'); await k.press('Enter');
  // 待つ間に Ctrl+Z で今の削除を取り消す
  await k.press('Control+z');
  await brief('during wait (2nd)');
  await page.waitForTimeout(3300);
  const c = await brief('after 2nd save');
  const srv = await page.evaluate(() => window.__e4.server.log.map((l) => ({ ok: l.ok, ins: l.payload.insert.map((r) => r.date + '/' + r.clockIn), upd: l.payload.update.map((u) => u.id.slice(0, 12) + ':' + u.columnKeys.join('+') + '=' + u.row.clockIn), del: l.payload.delete })));
  console.log('server log', JSON.stringify(srv));
  const tail = await page.evaluate(() => window.__e4.rows().slice(-5).map((r) => `${r.id.slice(0, 12)} ${r.date} ${r.clockIn}`));
  console.log('client tail', JSON.stringify(tail));
  console.log('row1', JSON.stringify(await page.evaluate(() => window.__e4.rows()[0].clockIn)));
  console.log('server has 12-19?', await page.evaluate(() => window.__e4.server.snapshot().filter((r) => r.date === '2026-12-19').length));
  await page.screenshot({ path: SHOTS + '19-after-slow-save.png' });
  // 3 回目
  await page.getByRole('button', { name: '保存' }).click();
  await page.waitForTimeout(3300);
  await brief('after 3rd save');
  const eq = await page.evaluate(() => {
    const a = window.__e4.rows(); const b = window.__e4.server.snapshot();
    const key = (r) => JSON.stringify(r);
    const sa = new Set(a.map(key)); const sb = new Set(b.map(key));
    return { client: a.length, server: b.length, onlyServer: b.filter((r) => !sa.has(key(r))).map((r) => r.id + ' ' + r.date + ' ' + r.clockIn), onlyClient: a.filter((r) => !sb.has(key(r))).map((r) => r.id + ' ' + r.date + ' ' + r.clockIn) };
  });
  console.log('consistency', JSON.stringify(eq));
  await browser.close();
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
})();
