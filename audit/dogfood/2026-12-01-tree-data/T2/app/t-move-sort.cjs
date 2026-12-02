const L = require('./lib.cjs');
const scrollTo = (page, key) => page.evaluate((k) => window.__t2.grid().scrollToRow(window.__t2.grid().getViewRowIndex(k), { align: 'center' }), key);
(async () => {
  const { browser, page, logs } = await L.open('?arrive=0&fail=0&follow=row');
  const h = await page.evaluate(() => { const e = [...document.querySelectorAll('[role=columnheader]')].find((x) => x.textContent.trim().startsWith('サイズ')); const r = e.getBoundingClientRect(); return { x: r.x + 30, y: r.y + r.height / 2 }; });
  await page.keyboard.down('Shift'); await page.mouse.click(h.x, h.y); await page.mouse.click(h.x, h.y); await page.keyboard.up('Shift');
  await L.settle(page, 500);
  console.log('sort', JSON.stringify(await page.evaluate(() => window.__t2.grid().getState().sort)));
  const ids = await page.evaluate(() => { const rows = window.__t2.rows(); const home = rows.find((r) => r.name === 'ホーム' && !r.parentId); const shared = rows.find((r) => r.name === '共有ドライブ' && !r.parentId); const mitsu = rows.find((r) => r.name === '見積' && r.parentId === home.id); return { home: home.id, shared: shared.id, mitsu: mitsu.id }; });
  await scrollTo(page, ids.mitsu); await L.settle(page, 300);
  await L.clickCell(page, ids.mitsu, 'name'); await L.settle(page, 200);
  await page.click('[data-testid=cut]');
  await scrollTo(page, ids.shared); await L.settle(page, 300);
  await L.clickCell(page, ids.shared, 'name'); await L.settle(page, 200);
  await page.click('[data-testid=move]');
  await L.settle(page, 400);
  await L.verify(page, {}, 'move under size-desc sort');
  await scrollTo(page, ids.mitsu); await L.settle(page, 300);
  await L.verify(page, {}, 'move under sort @mitsu');
  console.log('active', JSON.stringify(await L.activeInfo(page)), 'mitsu level', await page.evaluate((k) => document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${k}"]`)?.getAttribute('aria-level'), ids.mitsu));
  // 絞り込み中に新着が来る
  const input = page.getByPlaceholder('グローバルフィルター');
  await input.click();
  await page.keyboard.type('新着');
  await page.waitForTimeout(3000);
  for (let i = 0; i < 3; i++) { await page.click('[data-testid=add-one]'); await L.settle(page, 300); }
  await page.waitForTimeout(2500);
  await L.verify(page, {}, 'filter 新着 + arrivals');
  console.log('rowcount', await page.evaluate(() => document.querySelector('.ssg-scroll-container').getAttribute('aria-rowcount')));
  await L.shot(page, 'filter-arrivals');
  console.log(logs.join('\n'));
  await browser.close();
})();
