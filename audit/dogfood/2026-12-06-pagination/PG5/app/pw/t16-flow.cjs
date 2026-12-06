const { open, shot, verifyRendered, cellAtHeader, pagerClick, visibleRows, wheelBody } = require('./common.cjs');
(async () => {
  const mode = process.argv[2] || 'signal';
  const base = process.argv[3] || 'http://localhost:5685';
  const log = (...a) => console.log(...a);
  const { browser, page, logs } = await open(`${base}/?mode=${mode}&delay=300&savefail=${process.argv[4] || '0.5'}`);
  const info = () => page.evaluate(() => window.__pg5.grid()?.getPageInfo());
  const getRow = (k) => page.evaluate((k) => window.__pg5.rows().find((r) => String(r.id) === String(k)), k);
  await page.waitForFunction(() => window.__pg5.rows().length > 0, null, { timeout: 15000 });
  await page.waitForTimeout(400);
  // 範囲選択 → ページ替え
  await page.evaluate(() => window.__pg5.grid().setPage(1));
  await page.waitForTimeout(300);
  let a = await cellAtHeader(page, 52, 'date'), b = await cellAtHeader(page, 56, 'people');
  await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 5 }); await page.mouse.up();
  await page.waitForTimeout(200);
  log('range sel', JSON.stringify(await page.evaluate(() => window.__pg5.grid().getSelection())));
  await pagerClick(page, '次のページ');
  await page.waitForTimeout(400);
  log('after page change sel', JSON.stringify(await page.evaluate(() => window.__pg5.grid().getSelection())), 'aria-selected', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[aria-selected="true"]')].map((c) => c.closest('[role="row"]').getAttribute('aria-rowindex') + ':' + c.getAttribute('data-ssg-col-key')))));
  await shot(page, `t16-${mode}-range-after-page.png`);
  // 予約番号で探す(別のページ)
  const target = await page.evaluate(() => window.__pg5.rows()[2222]);
  await page.fill('[data-testid="search-code"]', target.code);
  await page.click('[data-testid="find-btn"]');
  await page.waitForTimeout(400);
  const sel = await page.evaluate(() => window.__pg5.grid().getSelection());
  log('find code', target.code, 'page', JSON.stringify(await info()), 'sel', JSON.stringify(sel), 'focus', await page.evaluate(() => document.activeElement?.className));
  const vr = (await visibleRows(page)).filter((r) => r.visible);
  const hit = vr.find((r) => r.cells.code === target.code);
  log('target row visible?', !!hit, hit && JSON.stringify([hit.header, hit.selected]));
  // 続けて打つ(探した予約の顧客名を直す)
  await page.keyboard.press('F2'); await page.keyboard.press('Control+A'); await page.keyboard.type('変更 太郎'); await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  log('edited target', JSON.stringify((await getRow(target.id)).customer));
  // いくつかのページで直す
  for (const [p, n] of [[0, 3], [10, 505], [59, 2999]]) {
    await page.evaluate((p) => window.__pg5.grid().setPage(p), p);
    await page.waitForTimeout(300);
    if (n > (await info()).firstRow + 14) await wheelBody(page, 10);
    const c = await cellAtHeader(page, n, 'people');
    await page.mouse.click(c.x, c.y);
    await page.keyboard.type('9');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
  }
  log('keys at 3/505/2999', JSON.stringify(await page.evaluate(() => [2, 504, 2998].map((i) => window.__pg5.grid().getRowKey(i)))));
  const ch = await page.evaluate(() => window.__pg5.grid().getChanges());
  log('changes', JSON.stringify(ch.rows.map((r) => [r.rowKey, r.columnKeys, r.row.people, r.row.customer])));
  // CSV(このページ)
  const csvPage = await page.evaluate(() => window.__pg5.grid().exportCsv({ scope: 'page' }));
  const csvView = await page.evaluate(() => window.__pg5.grid().exportCsv());
  log('csv page lines', csvPage.trim().split('\n').length, 'first data', csvPage.split('\n')[1], 'csv view lines', csvView.trim().split('\n').length);
  // 保存(失敗 50%)を数回
  for (let i = 0; i < 4; i++) {
    const before = await page.evaluate(() => window.__pg5.grid().getChanges().rowCount);
    if (before === 0) break;
    await page.click('[data-testid="save"]');
    await page.waitForFunction(() => !document.querySelector('[data-testid="save"]').textContent.includes('保存中'), null, { timeout: 5000 });
    await page.waitForTimeout(200);
    const s = await page.evaluate(() => window.__pg5.debug.saves.at(-1));
    log(`save ${i}`, s.ok, JSON.stringify(s.request), 'message', await page.textContent('[data-testid="message"]'), 'remaining', await page.evaluate(() => window.__pg5.grid().getChanges().rowCount));
  }
  log('LOGS\n' + logs.filter((l) => !l.includes('[vite]')).join('\n').slice(0, 3000));
  await browser.close();
})();
