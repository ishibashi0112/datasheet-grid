const L = require('./lib.cjs');
(async () => {
  await L.resetServer();
  const { browser, page, logs } = await L.open('/');
  await page.evaluate(() => window.__rc2.handle().applyState({ sort: [{ columnKey: 'customer', direction: 'asc' }] }));
  await page.waitForTimeout(500);
  await page.evaluate(() => window.__rc2.handle().openFind({ query: 'Acme Corp.', replace: true }));
  await L.waitCount(page);
  await page.fill(L.F.repl, 'Zeta Corp.');
  console.log('start', (await L.findState(page)).count);
  await page.evaluate(() => { window.__rc2.rowsChanges.length = 0; });
  for (let i = 0; i < 5; i++) { await (await L.btn(page, 'Replace')).click(); await page.waitForTimeout(200); }
  let st = await L.appState(page);
  console.log('5 clicks sorted: count', (await L.findState(page)).count, 'changed', st.rowsChanges.flatMap((c) => c.changed).map((c) => c.id).join(','));
  // rapid: two clicks in the same task
  await page.evaluate(() => { window.__rc2.rowsChanges.length = 0; });
  await page.evaluate(() => { const b = [...document.querySelectorAll('.ssg-find-bar-text-btn')].find((x) => x.textContent === 'Replace'); b.click(); b.click(); b.click(); });
  await page.waitForTimeout(500);
  st = await L.appState(page);
  const ids = st.rowsChanges.flatMap((c) => c.changed).map((c) => c.id);
  const rows = await page.evaluate(() => window.__rc2.rows());
  const nowZeta = rows.filter((r) => r.customer === 'Zeta Corp.').length;
  console.log('3 rapid clicks: onRowsChange calls', st.rowsChanges.length, 'changed', ids.join(','), '| Zeta rows now', nowZeta, '(expect 8)', 'count', (await L.findState(page)).count);
  // rapid via handle replaceNext x3 in same tick
  const r = await page.evaluate(() => { const h = window.__rc2.handle(); return [h.replaceNext('Zeta Corp.'), h.replaceNext('Zeta Corp.'), h.replaceNext('Zeta Corp.')]; });
  await page.waitForTimeout(500);
  console.log('handle replaceNext x3 same tick', JSON.stringify(r), 'Zeta rows now', await page.evaluate(() => window.__rc2.rows().filter((r) => r.customer === 'Zeta Corp.').length), '(expect 11)');
  // undo the 3 rapid -> each one step?
  console.log(logs.filter((l) => !/DevTools|HMR/.test(l)).join('\n'));
  await browser.close();
})();
