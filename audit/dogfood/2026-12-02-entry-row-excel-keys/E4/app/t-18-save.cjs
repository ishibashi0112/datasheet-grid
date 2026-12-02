const { open, changes, active, rowsLen, focusInfo, SHOTS } = require('./t-common.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const k = page.keyboard;
  const brief = async (l) => {
    const c = await changes(page);
    const status = await page.evaluate(() => document.querySelector('[data-testid=status]').textContent);
    console.log(l.padEnd(30), `rows=${await rowsLen(page)} added=[${c.added.map((a) => a.row.date + '/' + (a.row.clockIn || '-')).join(', ')}] upd=[${c.rows.map((r) => r.key + ':' + r.cols.join('+')).join(', ')}] removed=[${c.removed.map((r) => r.key).join(', ')}] status="${status}"`);
    return c;
  };
  const gotoNew = async () => { await k.press('Control+End'); await k.press('ArrowDown'); await k.press('Home'); };
  const clickCell = async (rowIndex1, col) => { await page.evaluate((i) => window.__e4.grid().scrollToRow(i, { align: "center" }), rowIndex1 - 1); await page.waitForTimeout(100); return page.locator(`.ssg-body-row[aria-rowindex="${rowIndex1 + 1}"] .ssg-body-cell`).nth(col).click(); };
  // 1) 既存の行を直す: 行 1 の出勤
  await clickCell(1, 2); await k.type('9:5'); await k.press('Enter');
  // 2) 行 3〜4 を消す
  await clickCell(3, 2); await k.press('Shift+ArrowDown'); await k.press('Shift+Space');
  await page.getByRole('button', { name: '選んだ行を消す' }).click();
  await page.locator('.ssg-shell').focus();
  // 3) 入力行で 2 行
  await gotoNew();
  await k.type('2026-12-18'); await k.press('Tab'); await k.press('Tab'); await k.type('8:0'); await k.press('Enter');
  await k.press('Home'); await k.type('2026-12-19'); await k.press('Enter');
  const c1 = await brief('before save');
  // 保存(待つ間に操作)
  await page.getByRole('button', { name: '保存' }).click();
  await page.waitForTimeout(100);
  await page.locator('.ssg-shell').focus();
  await gotoNew();
  await k.type('2026-12-20'); await k.press('Enter'); // 待つ間に足した行
  await clickCell(6, 2); await k.type('07:45'); await k.press('Enter'); // 待つ間に直したセル(行 6 = att-000008 after removal?)
  // 待つ間に送った足した行(2026-12-18)の出勤を直す
  await gotoNew(); await k.press('ArrowUp'); await k.press('ArrowUp'); await k.press('ArrowUp');
  const actRow = await page.evaluate(() => { const a = window.__e4.grid().getActiveCell(); return window.__e4.rows()[a.row]; });
  console.log('editing sent-added row during wait:', actRow.date, actRow.id.slice(0, 12));
  await k.press('ArrowRight'); await k.press('ArrowRight'); await k.type('08:15'); await k.press('Enter');
  // 待つ間に 1 行消す(行 10)
  await clickCell(10, 2); await k.press('Shift+Space');
  await page.getByRole('button', { name: '選んだ行を消す' }).click();
  await brief('during wait');
  await page.waitForTimeout(1200);
  const c2 = await brief('after save');
  const srv = await page.evaluate(() => ({ n: window.__e4.server.snapshot().length, log: window.__e4.server.log.map((l) => ({ ok: l.ok, ins: l.payload.insert.map((r) => r.date + '/' + r.clockIn), upd: l.payload.update.map((u) => u.id + ':' + u.columnKeys.join('+') + '=' + u.row.clockIn), del: l.payload.delete })) }));
  console.log('server', JSON.stringify(srv));
  const tail = await page.evaluate(() => window.__e4.rows().slice(-4).map((r) => ({ id: r.id.slice(0, 12), date: r.date, clockIn: r.clockIn })));
  console.log('client tail', JSON.stringify(tail));
  const r1 = await page.evaluate(() => window.__e4.rows().find((r) => r.id === 'att-000001'));
  console.log('row1 clockIn after normalize:', r1.clockIn);
  await page.screenshot({ path: SHOTS + '18a-after-save.png' });
  // 2 回目の保存(待つ間の変更)
  await page.getByRole('button', { name: '保存' }).click();
  await page.waitForTimeout(1200);
  await brief('after 2nd save');
  const srv2 = await page.evaluate(() => window.__e4.server.log.slice(-1).map((l) => ({ ok: l.ok, ins: l.payload.insert.map((r) => r.date + '/' + r.clockIn), upd: l.payload.update.map((u) => u.id.slice(0, 12) + ':' + u.columnKeys.join('+') + '=' + u.row.clockIn), del: l.payload.delete })));
  console.log('server 2nd', JSON.stringify(srv2));
  // サーバーとクライアントが一致するか
  const eq = await page.evaluate(() => {
    const a = window.__e4.rows(); const b = window.__e4.server.snapshot();
    const key = (r) => JSON.stringify(r);
    const sa = new Set(a.map(key)); const diff = b.filter((r) => !sa.has(key(r)));
    return { client: a.length, server: b.length, diff: diff.slice(0, 3) };
  });
  console.log('consistency', JSON.stringify(eq));
  await browser.close();
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
})();
