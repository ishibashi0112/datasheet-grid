// シナリオ D: 置換 → trackChanges の印 → 保存(成功 / 失敗 / 保存中の置換)
const h = require('./h.cjs');
(async () => {
  const { browser, page, logs } = await h.open();
  const log = (...a) => console.log(a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' '));
  const before = await h.rows(page);
  const badge = () => page.locator('[data-testid=unsaved-badge]').textContent();
  const msg = () => page.locator('[data-testid=message]').textContent().catch(() => null);
  const serverLog = () => page.evaluate(() => window.__rc1.server.log.map(e => ({ call: e.call, ok: e.ok, n: e.payload.length, cells: e.payload.reduce((s, p) => s + p.columnKeys.length, 0) })));
  const serverDb = (id) => page.evaluate((id) => window.__rc1.server.db.get(id), id);
  await h.clickCell(page, 'SO-26-00001', 'item');
  await h.openReplace(page, '(株)', '株式会社');
  await h.replaceAllBtn(page);
  log('置換後 バッジ:', await badge(), 'state:', await h.findState(page));
  const marks = await page.evaluate(() => ({ cells: document.querySelectorAll('.ssg-body-cell--unsaved').length, rowsHdr: document.querySelectorAll('.ssg-row-header-cell--unsaved').length }));
  log('画面の印(描かれている分):', marks);
  await page.keyboard.press('Escape').catch(() => {});
  await h.clickCell(page, 'SO-26-00003', 'item');
  await page.keyboard.press('Escape');
  await page.screenshot({ path: h.SHOTS + 'd-marks.png', clip: { x: 0, y: 100, width: 1500, height: 420 } });
  // 保存 1(成功)
  await page.locator('[data-testid=save]').click();
  await page.waitForTimeout(100);
  log('保存中 ボタン loading?', await page.locator('[data-testid=save]').getAttribute('data-loading'));
  await page.waitForFunction(() => window.__rc1.server.log.length >= 1);
  await page.waitForTimeout(200);
  log('保存 1 後:', await badge(), await msg(), await serverLog());
  log('サーバーの SO-26-00002:', await serverDb('SO-26-00002'));
  // 保存 2: 失敗させる
  await h.clickCell(page, 'SO-26-00001', 'item');
  await h.openReplace(page, '急ぎ', '至急');
  await h.replaceAllBtn(page);
  const nAfter2 = await badge();
  await page.evaluate(() => window.__rc1.server.setFailNext(true));
  await page.locator('[data-testid=save]').click();
  await page.waitForFunction(() => window.__rc1.server.log.length >= 2);
  await page.waitForTimeout(200);
  log('保存 2(失敗)前:', nAfter2, '後:', await badge(), await msg(), (await serverLog()).slice(-1));
  log('失敗後 getChanges:', await h.changes(page).then(c => ({ rowCount: c.rowCount, cellCount: c.cellCount, cols: [...new Set(c.rows.flatMap(r => r.cols))] })));
  // 保存 3: 保存中に別の置換をする
  await page.locator('[data-testid=save]').click();
  await page.waitForTimeout(100);
  await h.clickCell(page, 'SO-26-00001', 'item');
  await h.openReplace(page, '午前中着指定', '午前着');
  await h.replaceAllBtn(page);
  // 保存中に 至急 → 大至急 にも(送った値をもう一度書き換える)
  await h.openReplace(page, '至急', '大至急');
  await h.replaceAllBtn(page);
  await page.waitForFunction(() => window.__rc1.server.log.length >= 3);
  await page.waitForTimeout(300);
  const c3 = await h.changes(page);
  const cols3 = {}; for (const r of c3.rows) for (const c of r.cols) { const v = r.row[c]; cols3[v] = (cols3[v] || 0) + 1; }
  log('保存 3 後(保存中に置換):', await badge(), await msg(), (await serverLog()).slice(-1), '残る未保存の値:', cols3);
  // 至急 → 大至急 の行の original はサーバーの値(至急)か
  const one = c3.rows.find(r => r.row.note === '大至急');
  log('大至急 の行:', one && { k: one.k, cols: one.cols, original: one.original.note }, 'サーバー:', one && (await serverDb(one.k)).note);
  // 保存 4(成功)
  await page.locator('[data-testid=save]').click();
  await page.waitForFunction(() => window.__rc1.server.log.length >= 4);
  await page.waitForTimeout(300);
  log('保存 4 後:', await badge(), await msg(), (await serverLog()).slice(-1));
  // 保存後に Ctrl+Z → 未保存に戻るか
  await h.clickCell(page, 'SO-26-00001', 'item');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+z'); await page.waitForTimeout(400);
  log('保存後の Ctrl+Z:', await badge());
  // サーバーの中身と今の行の比較(Ctrl+Z の前の状態 = 全部保存済み)
  log('logs:', logs);
  await browser.close();
})();
