const { open, cellCenter, waitLoaded, menuItems, clickMenu, sleep } = require('./lib.cjs');
const writes = (page) => page.evaluate(() => window.__app.serverLog.filter((e) => e.type === 'updateRows').length);
const menuOpen = (page) => page.evaluate(() => !!document.querySelector('[role="menu"]'));
const cellText = (page, rowKey, colKey) => page.evaluate(([r, c]) => document.querySelector(`[role="row"][data-row-key="${r}"] [data-ssg-col-key="${c}"]`)?.textContent, [String(rowKey), colKey]);
const setDelay = (page, ms) => page.evaluate((ms) => { window.__app.serverControls.minDelay = ms; window.__app.serverControls.maxDelay = ms; }, ms);
(async () => {
  const mode = process.argv[2] || 'keep';
  const { browser, page, logs } = await open();
  await waitLoaded(page);
  if (mode === 'skeleton') {
    await page.selectOption('[data-testid="refetch"]', 'skeleton');
    await page.waitForTimeout(300);
  }
  console.log('mode', mode, 'root class:', await page.evaluate(() => document.querySelector('.ssg-root')?.className));
  await page.waitForTimeout(500);
  // a) 取り直しの間の右クリック
  await setDelay(page, 2500);
  await page.click('[data-testid="refresh"]');
  await page.waitForTimeout(300);
  console.log('a) refetching?', await page.evaluate(() => ({ cls: document.querySelector('.ssg-root')?.className, busy: document.querySelector('[role="grid"]')?.getAttribute('aria-busy'), counts: window.__app.gridRef.current.getRowCounts() })));
  let c = await cellCenter(page, 5, 'name').catch(() => null);
  console.log('   cell 5 found?', !!c, 'skeleton rows:', await page.evaluate(() => document.querySelectorAll('.ssg-body-row--skeleton, [class*="skeleton"]').length));
  // 実際のマウスで右クリック: 行の位置(2 行目のあたり)
  const grid = await page.evaluate(() => { const r = document.querySelector('.ssg-scroll-container')?.getBoundingClientRect(); return r && { x: r.x, y: r.y }; });
  await page.mouse.click(grid.x + 250, grid.y + 40 + 36 * 4 + 18, { button: 'right' });
  await page.waitForTimeout(200);
  console.log('   取り直しの間のメニュー:', JSON.stringify(await menuItems(page)));
  await page.screenshot({ path: `/tmp/dogfood-mn/MN4/shots/06-${mode}-during.png` });
  const w0 = await writes(page);
  if (await menuOpen(page)) {
    const clear = page.getByRole('menuitem', { name: '内容を消す', exact: true });
    await clear.click({ force: true, timeout: 2000 }).catch((e) => console.log('   click err', e.message.split('\n')[0]));
    await page.waitForTimeout(200);
    console.log('   押せない「内容を消す」を押した後 menu open?', await menuOpen(page), 'writes +', (await writes(page)) - w0);
    await page.keyboard.press('Escape');
  }
  // キー: Shift+F10 / Delete / Ctrl+V
  await waitLoaded(page, 8000);
  await page.waitForTimeout(500);
  // b) メニューを開いたまま取り直しが始まる
  c = await cellCenter(page, 6, 'memo').catch(() => null);
  await page.evaluate(() => window.__app.gridRef.current.scrollToCell(0, window.__app.gridRef.current.getColIndex('kana')));
  await page.waitForTimeout(300);
  const before = await cellText(page, 6, 'kana');
  c = await cellCenter(page, 6, 'kana');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await page.waitForTimeout(200);
  console.log('b) 開いた時のメニュー:', JSON.stringify(await menuItems(page)));
  await page.evaluate(() => window.__app.gridRef.current.refreshServerSide());
  await page.waitForTimeout(300);
  console.log('   取り直しが始まった後: menu open?', await menuOpen(page), JSON.stringify(await menuItems(page)));
  if (await menuOpen(page)) {
    await page.getByRole('menuitem', { name: '内容を消す', exact: true }).click({ timeout: 2000 }).catch((e) => console.log('   click err', e.message.split('\n')[0]));
    await page.waitForTimeout(300);
    console.log('   押した後 writes +', (await writes(page)) - w0, ' 6 kana', before, '→', await cellText(page, 6, 'kana'));
  }
  await waitLoaded(page, 8000);
  await page.waitForTimeout(600);
  console.log('   取り直しの後 6 kana', await cellText(page, 6, 'kana'), 'server:', await page.evaluate(() => window.__app.getServerCustomer(6).kana));
  // c) スクロールして未ロードの行で右クリック
  await setDelay(page, 3000);
  await page.evaluate(() => window.__app.gridRef.current.scrollToRow(60000, { align: 'start' }));
  await page.waitForTimeout(400);
  console.log('c) 未ロード:', await page.evaluate(() => window.__app.gridRef.current.getRowCounts()));
  await page.mouse.click(grid.x + 250, grid.y + 40 + 36 * 3 + 18, { button: 'right' });
  await page.waitForTimeout(200);
  console.log('   未ロードの行の右クリック: menu?', JSON.stringify(await menuItems(page)));
  await page.screenshot({ path: `/tmp/dogfood-mn/MN4/shots/06-${mode}-unloaded.png` });
  await page.keyboard.press('Escape');
  // アクティブセルを未ロードの行に置いて Shift+F10 / Shift+F2
  await page.mouse.click(grid.x + 250, grid.y + 40 + 36 * 3 + 18);
  await page.waitForTimeout(100);
  console.log('   active:', JSON.stringify(await page.evaluate(() => window.__app.gridRef.current.getActiveCell())));
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(200);
  console.log('   未ロードで Shift+F10: menu?', JSON.stringify(await menuItems(page)));
  await page.keyboard.press('Escape');
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(400);
  console.log('   未ロードで Shift+F2: dialog?', await page.evaluate(() => !!document.querySelector('[role="dialog"]')));
  console.log('   openCellNote(60005, 2):', await page.evaluate(() => window.__app.gridRef.current.openCellNote(60005, 2)));
  await waitLoaded(page, 8000);
  await page.waitForTimeout(500);
  console.log('   ロードの後に dialog?', await page.evaluate(() => !!document.querySelector('[role="dialog"]')));
  await page.keyboard.press('Escape');
  console.log(logs.join('\n'));
  await browser.close();
})();
