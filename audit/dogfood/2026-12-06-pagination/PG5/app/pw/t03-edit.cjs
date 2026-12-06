const { open, shot, visibleRows, verifyRendered, cellAtHeader, pagerClick, wheelBody } = require('./common.cjs');
(async () => {
  const mode = process.argv[2] || 'signal';
  const base = process.argv[3] || 'http://localhost:5685';
  const { browser, page, logs } = await open(`${base}/?mode=${mode}&delay=300&savefail=0`);
  await page.waitForFunction(() => window.__pg5.rows().length > 0);
  await page.waitForTimeout(500);
  const log = (...a) => console.log(...a);
  const keyAt = (n) => page.evaluate((n) => String(window.__pg5.grid().getRowKey(n - 1)), n);
  const lastChange = () => page.evaluate(() => window.__pg5.debug.rowsChanges.at(-1));
  const changes = () => page.evaluate(() => { const c = window.__pg5.grid().getChanges(); return c.rows.map((r) => `${r.rowKey}:${r.columnKeys.join('+')}`); });
  const rowById = (id) => page.evaluate((id) => window.__pg5.rows().find((r) => String(r.id) === String(id)), id);
  const goPage = async (p) => { await page.evaluate((p) => window.__pg5.grid().setPage(p), p); await page.waitForTimeout(300); };

  // 1) 3 ページ目(101〜150)で 1 セル編集
  await pagerClick(page, 'ページ 3');
  await page.waitForTimeout(300);
  let c = await cellAtHeader(page, 103, 'memo');
  const k103 = c.key;
  await page.mouse.click(c.x, c.y);
  await page.keyboard.press('F2');
  await page.keyboard.press('Control+A');
  await page.keyboard.type('窓側の席');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  log('edit p3 r103 key', k103, 'last change', JSON.stringify(await lastChange()), 'row', JSON.stringify((await rowById(k103)).memo));
  log('changes', JSON.stringify(await changes()));
  const active = await page.evaluate(() => window.__pg5.grid().getSelection());
  log('active after Enter', JSON.stringify(active));
  // 2) ページ 4 へ替えて、未保存の印が別の行に付いていないか
  await pagerClick(page, '次のページ');
  await page.waitForTimeout(300);
  const p4 = await visibleRows(page);
  log('p4 unsaved marks', JSON.stringify(p4.filter((r) => r.unsaved.length || /unsaved/.test(r.rowClass) || /unsaved/.test(r.headerClass || '')).map((r) => [r.header, r.key, r.unsaved])));
  log('p4 verify', JSON.stringify(await verifyRendered(page)));
  await pagerClick(page, '前のページ');
  await page.waitForTimeout(300);
  const p3 = await visibleRows(page);
  log('p3 unsaved marks', JSON.stringify(p3.filter((r) => r.unsaved.length).map((r) => [r.header, r.key, r.unsaved])));
  // 3) コピー(3 ページ目の 2×2)して、4 ページ目の末尾近く(199 行目)へ貼る = ページの端をまたぐ
  c = await cellAtHeader(page, 105, 'customer');
  await page.mouse.click(c.x, c.y);
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Control+C');
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  log('clipboard', JSON.stringify(clip));
  await goPage(3); // 4 ページ目 151〜200
  await wheelBody(page, 10);
  c = await cellAtHeader(page, 199, 'customer');
  const k199 = c.key, k200 = await keyAt(200), k201 = await keyAt(201);
  await page.mouse.click(c.x, c.y);
  await page.keyboard.press('Control+V');
  await page.waitForTimeout(300);
  log('paste at 199: keys 199/200/201', k199, k200, k201, 'last change', JSON.stringify(await lastChange()));
  await shot(page, `t03-${mode}-paste-edge.png`);
  // 4) Delete(4 ページ目の 160〜161 の人数)
  await wheelBody(page, 10, -400);
  c = await cellAtHeader(page, 160, 'people');
  const k160 = c.key, k161 = await keyAt(161);
  await page.mouse.click(c.x, c.y);
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Delete');
  await page.waitForTimeout(200);
  log('delete 160-161', k160, k161, 'last change', JSON.stringify(await lastChange()));
  // 5) Ctrl+A → このページだけ?
  await page.keyboard.press('Control+A');
  await page.waitForTimeout(100);
  log('ctrl+a selection', JSON.stringify(await page.evaluate(() => window.__pg5.grid().getSelection())));
  await page.keyboard.press('Control+C');
  const clipAll = await page.evaluate(() => navigator.clipboard.readText());
  log('ctrl+a copy lines', clipAll.split('\n').length, JSON.stringify(clipAll.split('\n')[0]), JSON.stringify(clipAll.split('\n').at(-1)));
  // 6) 1 ページ目へ戻って Ctrl+Z を 3 回(Delete → paste → edit)
  await goPage(0);
  c = await cellAtHeader(page, 2, 'customer');
  await page.mouse.click(c.x, c.y);
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('Control+Z');
    await page.waitForTimeout(300);
    const info = await page.evaluate(() => window.__pg5.grid().getPageInfo());
    log(`undo ${i + 1}: page`, info.page, 'last change', JSON.stringify(await lastChange()), 'selection', JSON.stringify(await page.evaluate(() => window.__pg5.grid().getSelection())));
  }
  log('changes after undo', JSON.stringify(await changes()));
  log('memo of 103 after undo', JSON.stringify((await rowById(k103)).memo));
  // redo
  await page.keyboard.press('Control+Shift+Z');
  await page.waitForTimeout(300);
  log('redo: page', (await page.evaluate(() => window.__pg5.grid().getPageInfo())).page, JSON.stringify(await lastChange()));
  log('changes', JSON.stringify(await changes()));
  log('verify', JSON.stringify(await verifyRendered(page)));
  log('LOGS\n' + logs.filter((l) => !l.includes('[vite]')).join('\n'));
  await browser.close();
})();
