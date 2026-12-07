const { open, cellCenter, rowHeaderCenter, waitLoaded, menuItems } = require('./lib.cjs');
const tag = process.argv[2] || 'x';
const out = {};
const menuHtml = (page) => page.evaluate(() => { const m = document.querySelector('[role="menu"]'); return m ? m.outerHTML.replace(/ id="[^"]*"/g, '').replace(/_r_[0-9a-z]+_/g, 'ID').replace(/style="[^"]*"/g, '') : null; });
const focused = (page) => page.evaluate(() => { const a = document.activeElement; return a ? `${a.tagName}[${a.getAttribute('role')}] ${(a.textContent || '').trim().slice(0, 12)}` : null; });
(async () => {
  const { browser, page, logs } = await open({ query: '?legacy=1' });
  await waitLoaded(page);
  await page.waitForTimeout(1000);
  let c = await cellCenter(page, 3, 'name');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await page.waitForTimeout(300);
  out.cellMenu = await menuItems(page);
  out.cellMenuHtml = await menuHtml(page);
  out.focusAfterRightClick = await focused(page);
  await page.screenshot({ path: `/tmp/dogfood-mn/MN4/shots/40-${tag}-menu.png`, clip: { x: 180, y: 200, width: 500, height: 320 } });
  await page.keyboard.press('ArrowDown');
  out.afterDown = await focused(page);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  out.focusAfterEsc = await focused(page);
  // 押せない項目
  c = await cellCenter(page, 3, 'name');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await page.getByRole('menuitem', { name: '選択範囲を CSV' }).click({ force: true }).catch(() => {});
  await page.waitForTimeout(200);
  out.disabledClicked = await page.evaluate(() => window.__app.actionLog.slice());
  out.menuOpenAfterDisabled = !!(await menuHtml(page));
  await page.keyboard.press('Escape');
  // 値をコピー
  c = await cellCenter(page, 4, 'kana');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await page.getByRole('menuitem', { name: '値をコピー' }).click();
  await page.waitForTimeout(200);
  out.copyValue = await page.evaluate(() => navigator.clipboard.readText());
  out.stateAfter = await page.evaluate(() => ({ a: window.__app.gridRef.current.getActiveCell(), s: window.__app.gridRef.current.getSelection() }));
  // 行番号
  const h = await rowHeaderCenter(page, 6);
  await page.mouse.click(h.x, h.y, { button: 'right' });
  await page.waitForTimeout(200);
  out.rowHeaderMenu = await menuItems(page);
  await page.keyboard.press('Escape');
  // キーボード: Shift+F10 / ContextMenu
  c = await cellCenter(page, 5, 'name');
  await page.mouse.click(c.x, c.y);
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(200);
  out.shiftF10 = await menuItems(page);
  out.shiftF10Focus = await focused(page);
  out.shiftF10Box = await page.evaluate(() => { const r = document.querySelector('[role="menu"]')?.getBoundingClientRect(); return r && [Math.round(r.x), Math.round(r.y)]; });
  const seq = [];
  for (const k of ['ArrowDown', 'ArrowDown', 'End', 'ArrowDown', 'Home', 'ArrowUp']) { await page.keyboard.press(k); seq.push(await focused(page)); }
  out.keySeq = seq;
  await page.keyboard.press('Escape');
  await page.keyboard.press('ContextMenu');
  await page.waitForTimeout(200);
  out.contextMenuKey = await menuItems(page);
  await page.keyboard.press('Escape');
  // キーの Ctrl+C / Ctrl+X / Ctrl+V / Delete
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(150);
  out.ctrlC = await page.evaluate(() => navigator.clipboard.readText());
  await page.keyboard.press('Control+x');
  await page.waitForTimeout(150);
  c = await cellCenter(page, 12, 'name');
  await page.mouse.click(c.x, c.y);
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(1200);
  c = await cellCenter(page, 15, 'kana');
  await page.mouse.click(c.x, c.y);
  await page.keyboard.press('Delete');
  await page.waitForTimeout(1200);
  out.writes = await page.evaluate(() => window.__app.serverLog.filter((e) => e.type === 'updateRows').map((e) => e.updates.map((u) => [u.rowKey, u.changes.map((c) => `${c.columnKey}:${c.previousValue}→${c.newValue}`)])));
  out.logs = logs;
  console.log(JSON.stringify(out, null, 1));
  await browser.close();
})();
