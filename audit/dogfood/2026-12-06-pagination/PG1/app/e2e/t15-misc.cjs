const { open, waitLoaded, visibleCell, SHOTS } = require('./lib.cjs');
const row = (page, id) => page.evaluate((id) => { const r = window.__pg1.getRows().find((x) => x.id === id); return r && { qty: r.qty, memo: r.memo }; }, id);
const S = (page) => page.evaluate(() => { const g = window.__pg1.grid.current; const s = g.getSelection(); return { start: s?.range?.start, end: s?.range?.end, page: g.getPageInfo().page }; });
(async () => {
  const { browser, page, logs } = await open();
  await page.goto('http://localhost:5681/?page=3&size=50');
  await waitLoaded(page);
  // 1) 編集中にページ送り
  let b = await visibleCell(page, 'JO-00103', 'memo');
  await page.mouse.click(b.x, b.y);
  await page.keyboard.type('xyz');
  await page.click('.ssg-pager--bar .ssg-pager-button--next');
  await page.waitForTimeout(300);
  console.log('1) edit then next page:', JSON.stringify(await row(page, 'JO-00103')), JSON.stringify(await S(page)), 'focus', await page.evaluate(() => document.activeElement.className));
  // 2) 範囲を選んでページ送り
  b = await visibleCell(page, 'JO-00155', 'qty');
  const c = await visibleCell(page, 'JO-00158', 'unitPrice');
  await page.mouse.move(b.x, b.y); await page.mouse.down(); await page.mouse.move(c.x, c.y, { steps: 4 }); await page.mouse.up();
  console.log('2a) range', JSON.stringify(await S(page)));
  await page.selectOption('.ssg-pager--bar .ssg-pager-size-select', '100');
  await page.waitForTimeout(300);
  console.log('2b) after size 100', JSON.stringify(await S(page)), JSON.stringify(await page.evaluate(() => window.__pg1.grid.current.getPageInfo())));
  // 3) フィルハンドルのダブルクリック(下へ埋める)— ページの末尾で止まるか
  await page.selectOption('.ssg-pager--bar .ssg-pager-size-select', '50');
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__pg1.grid.current.setPage(2));
  await page.waitForTimeout(300);
  b = await visibleCell(page, 'JO-00140', 'memo');
  await page.mouse.click(b.x, b.y);
  await page.keyboard.type('FILL');
  await page.keyboard.press('Enter');
  b = await visibleCell(page, 'JO-00140', 'memo');
  await page.mouse.click(b.x, b.y);
  await page.waitForTimeout(150);
  const fh = await page.evaluate(() => { const e = document.querySelector('.ssg-fill-handle'); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  const n0 = await page.evaluate(() => window.__pg1.log.rowsChanges.length);
  await page.mouse.dblclick(fh.x, fh.y);
  await page.waitForTimeout(400);
  const ch = await page.evaluate(() => { const l = window.__pg1.log.rowsChanges; return l.length ? l[l.length - 1].changedIds : []; });
  console.log('3) fill dblclick changes', await page.evaluate(() => window.__pg1.log.rowsChanges.length) - n0, ch.length, ch[0], ch[ch.length - 1], 'JO-00151 memo', JSON.stringify(await row(page, 'JO-00151')));
  await page.keyboard.press('Escape');
  // 4) setRows で取り直す版: ページは残るか、未保存は
  await page.evaluate(() => { window.__pg1.testKnobs.useSetRows = true; window.__pg1.testKnobs.fetchDelay = 800; });
  await page.evaluate(() => window.__pg1.grid.current.setPage(5));
  await page.waitForTimeout(200);
  await page.evaluate(() => window.__pg1.reload());
  await waitLoaded(page);
  console.log('4) after setRows reload', JSON.stringify(await page.evaluate(() => window.__pg1.grid.current.getPageInfo())), 'unsaved', JSON.stringify(await page.evaluate(() => window.__pg1.grid.current.getChanges().rows.map((r) => r.rowKey + ':' + r.columnKeys))));
  // 5) 速い連打
  const pc0 = await page.evaluate(() => window.__pg1.log.pageChanges.length);
  for (let i = 0; i < 8; i++) await page.click('.ssg-pager--bar .ssg-pager-button--next', { delay: 0 });
  await page.waitForTimeout(300);
  console.log('5) 8 clicks', JSON.stringify(await page.evaluate(() => window.__pg1.grid.current.getPageInfo())), 'pageChanges +', (await page.evaluate(() => window.__pg1.log.pageChanges.length)) - pc0, await page.evaluate(() => location.search), 'history', await page.evaluate(() => history.length));
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
