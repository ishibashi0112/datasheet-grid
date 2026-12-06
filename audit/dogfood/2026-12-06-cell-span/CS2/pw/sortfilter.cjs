const { open } = require('./lib.cjs');
const COLS = ['team', 'name', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun', 'note'];
(async () => {
  const { browser, page, logs } = await open('/');
  const changes = async () => page.evaluate(() => { const c = window.__rowsChanges; const out = c.map((x) => x.changed.map((r) => `${r.id}:${r.team}`)); window.__rowsChanges = []; return out; });
  const spans = async () => page.evaluate(() => [...document.querySelectorAll('[data-pane="left"] .ssg-body-cell--spanned[data-ssg-col-key="team"]')].map((el) => `${el.closest('[data-row-key]').getAttribute('data-row-key')}:${el.textContent}x${el.getAttribute('aria-rowspan')}`).join(' '));
  const viewKeys = async (n) => page.evaluate((n) => Array.from({ length: n }, (_, i) => window.__grid.getRowKey(i)).join(','), n);
  console.log('S1: 名前の見出しで並べ替え(列メニュー)');
  // Name の見出しのセルにフォーカスして Alt+↓ では開けない(アクティブセルの列)。セルを選んで Alt+↓
  await page.mouse.click(210, 180);
  await page.keyboard.press('Alt+ArrowDown'); await page.waitForTimeout(300);
  const items = await page.evaluate(() => [...document.querySelectorAll('[role="menuitem"], [role="menuitemradio"]')].map((e) => e.textContent.trim()));
  console.log('  menu', JSON.stringify(items));
  await page.screenshot({ path: 'shots/06-colmenu.png' });
  const sortItem = page.locator('[role="menuitemradio"], [role="menuitem"]').filter({ hasText: /Sort ascending/ }).first();
  await sortItem.click(); await page.waitForTimeout(400);
  console.log('  state', JSON.stringify(await page.evaluate(() => window.__grid.getState().sort)));
  console.log('  first rows', await viewKeys(12));
  console.log('  team spans', await spans());
  await page.screenshot({ path: 'shots/07-sorted.png' });
  // 並べ替えた後の結合を直す: 最初の結合
  const first = await page.evaluate(() => { const el = document.querySelector('[data-pane="left"] .ssg-body-cell--spanned[data-ssg-col-key="team"]'); const r = el.getBoundingClientRect(); return { x: r.x + 20, y: r.y + r.height - 10, key: el.closest('[data-row-key]').getAttribute('data-row-key'), rs: el.getAttribute('aria-rowspan') }; });
  console.log('  first merge', JSON.stringify(first));
  await page.mouse.click(first.x, first.y);
  await page.keyboard.type('Merged Team'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  console.log('  changes', JSON.stringify(await changes()));
  console.log('  first rows after', await viewKeys(12));
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300); await changes();
  console.log('S2: 並べ替えを外して全体フィルター "Trip"');
  await page.evaluate(() => window.__grid.applyState({ sort: [] }));
  await page.waitForTimeout(200);
  await page.click('input[placeholder="Filter all columns"]');
  await page.keyboard.type('Trip'); await page.waitForTimeout(800);
  console.log('  view', await viewKeys(14));
  console.log('  team spans', await spans());
  await page.screenshot({ path: 'shots/08-filtered.png' });
  const f2 = await page.evaluate(() => { const el = document.querySelector('[data-pane="left"] .ssg-body-cell--spanned[data-ssg-col-key="team"]'); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x + 20, y: r.y + 10, key: el.closest('[data-row-key]').getAttribute('data-row-key'), rs: el.getAttribute('aria-rowspan') }; });
  console.log('  first merge', JSON.stringify(f2));
  if (f2) {
    await page.mouse.click(f2.x, f2.y);
    await page.keyboard.press('Delete'); await page.waitForTimeout(300);
    console.log('  delete changes', JSON.stringify(await changes()));
    console.log('  view after delete', await viewKeys(14));
    await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
    console.log('  undo', JSON.stringify(await changes()));
  }
  console.log(logs.filter((l) => !l.includes('React DevTools') && !l.includes('HMR') && !l.includes('Fast Refresh')).join('\n'));
  await browser.close();
})();
