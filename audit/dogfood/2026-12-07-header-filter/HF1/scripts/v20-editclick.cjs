const L = require('./lib.cjs');
const rowById = (page, id) => page.evaluate((id) => window.__rows.find((r) => r.id === id), id);
(async () => {
  const { browser, page, logs } = await L.open({ query: '?motion=off' });
  const pos = (t) => page.evaluate((t) => { const c = [...document.querySelectorAll('[role="gridcell"]')].find(c => c.textContent === t); const b = c.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }, t);
  const p = await pos('深溝玉軸受 6204ZZ');
  await page.mouse.dblclick(p.x, p.y);
  await page.waitForTimeout(200);
  await page.keyboard.press('Control+a');
  await page.keyboard.type('Nut X');
  await L.input(page, 'stock').click();
  await page.waitForTimeout(300);
  console.log('commit on click to field:', (await rowById(page, 3)).name, 'focus', (await L.activeInfo(page)).hfKey, 'editor open?', await page.locator('.ssg-cell-editor').count());
  // 編集中に欄で同じ列の条件を打って、編集した行が外れる
  await page.mouse.dblclick(p.x, p.y);
  await page.waitForTimeout(200);
  await page.keyboard.press('Control+a');
  await page.keyboard.type('ベアリング');
  await L.input(page, 'name').click();
  await page.keyboard.type('Nut');
  await page.keyboard.press('Enter');
  await L.settle(page, 500);
  console.log('edit then filter: row3', (await rowById(page, 3)).name, 'shown', (await L.counts(page)).shown, 'exp', await L.expectCount(page, "r => r.name.toLowerCase().includes('nut')"), 'changes', JSON.stringify(await page.evaluate(() => window.__grid.getChanges().rows.map(r => [r.rowKey, r.columnKeys]))));
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')));
  await browser.close();
})();
