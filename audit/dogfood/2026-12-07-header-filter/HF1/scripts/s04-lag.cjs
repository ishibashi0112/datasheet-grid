const L = require('./lib.cjs');
async function poll(page, label, target) {
  const t1 = Date.now();
  let stateAt = null, rowsAt = null;
  for (let i = 0; i < 60; i++) {
    const s = await page.evaluate(() => ({ f: JSON.stringify(window.__grid.getState().filters.columnFilters), c: window.__grid.getRowCounts().shown, bar: [...document.querySelectorAll('.ssg-bottom-bar, .ssg-bar')].map(e=>e.textContent).join('|').slice(0,40) }));
    const dt = Date.now() - t1;
    if (stateAt == null && s.f !== '{}' ) stateAt = dt;
    if (rowsAt == null && s.c === target) { rowsAt = dt; }
    if (rowsAt != null && stateAt != null) break;
    await page.waitForTimeout(20);
  }
  console.log(label, 'state at', stateAt, 'ms, rows at', rowsAt, 'ms');
}
(async () => {
  const { browser, page } = await L.open({ query: process.env.Q || '' });
  // Enter
  const inp = L.input(page, 'name');
  await inp.click();
  await page.keyboard.type('ボルト', { delay: 10 });
  await page.keyboard.press('Enter');
  await poll(page, 'Enter', 312);
  await page.evaluate(() => window.__grid.applyState({ filters: { globalText: '', columnFilters: {} } }));
  await page.waitForTimeout(1500);
  // applyState
  await page.evaluate(() => { window.__t = performance.now(); window.__grid.applyState({ filters: { columnFilters: { name: { kind: 'text', value: 'ボルト' } } } }); });
  await poll(page, 'applyState', 312);
  await page.evaluate(() => window.__grid.applyState({ filters: { globalText: '', columnFilters: {} } }));
  await page.waitForTimeout(1500);
  // 2 回目の Enter
  await inp.click();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('cable', { delay: 10 });
  await page.keyboard.press('Enter');
  await poll(page, 'Enter2', 114);
  await browser.close();
})();
