const { open, cellCenter, waitLoaded } = require('./lib.cjs');
const setDelay = (page, ms) => page.evaluate((ms) => { window.__app.serverControls.minDelay = ms; window.__app.serverControls.maxDelay = ms; }, ms);
(async () => {
  const { browser, page, logs } = await open();
  await waitLoaded(page);
  await page.waitForTimeout(800);
  // A 遠くのメモを開いて Esc → ↓
  await page.click('[data-testid="open-note"]');
  await page.waitForTimeout(3000);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  const top0 = await page.evaluate(() => window.__app.gridRef.current.getScrollPosition?.() ?? null);
  console.log('A Esc 後 active:', JSON.stringify(await page.evaluate(() => window.__app.gridRef.current.getActiveCell())), 'scroll', JSON.stringify(top0));
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(500);
  console.log('  ↓ 後 active:', JSON.stringify(await page.evaluate(() => window.__app.gridRef.current.getActiveCell())), 'scroll', JSON.stringify(await page.evaluate(() => window.__app.gridRef.current.getScrollPosition?.() ?? null)));
  // B スケルトンの行の右クリックの既定(ブラウザのメニュー)は止めるか
  await page.evaluate(() => { window.__cm = []; window.addEventListener('contextmenu', (e) => { window.__cm.push({ prevented: e.defaultPrevented, cls: e.target.className }); }); });
  await setDelay(page, 4000);
  await page.evaluate(() => window.__app.gridRef.current.scrollToRow(60000, { align: 'start' }));
  await page.waitForTimeout(500);
  const pt = await page.evaluate(() => { const r = [...document.querySelectorAll('[role="row"]')].find((e) => e.getBoundingClientRect().top > 200 && e.getAttribute('data-pane') === 'center'); const b = r.getBoundingClientRect(); return { x: b.x + 120, y: b.y + b.height / 2, key: r.getAttribute('data-row-key'), cls: r.className, busy: r.getAttribute('aria-busy') }; });
  console.log('B 行:', JSON.stringify(pt), JSON.stringify(await page.evaluate(() => window.__app.gridRef.current.getRowCounts())));
  await page.mouse.click(pt.x, pt.y, { button: 'right' });
  await page.waitForTimeout(200);
  console.log('  contextmenu:', JSON.stringify(await page.evaluate(() => window.__cm)), ' menu?', await page.evaluate(() => !!document.querySelector('[role="menu"]')));
  await page.screenshot({ path: '/tmp/dogfood-mn/MN4/shots/34-skeleton-rc.png' });
  console.log(logs.filter((l) => !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
