const L = require('./lib.cjs');
(async () => {
  for (const mode of ['filter', 'sort']) {
    await L.resetServer();
    const { browser, page, logs } = await L.open('/');
    if (mode === 'filter') { await page.fill('input[placeholder="Filter all columns"]', 'K.K.'); await page.waitForTimeout(800); }
    else { await page.evaluate(() => window.__rc2.handle().applyState({ sort: [{ columnKey: 'customer', direction: 'asc' }] })); await page.waitForTimeout(600); }
    // the first 10 visible rows, customer column
    const ids = await page.evaluate(() => [...new Set([...document.querySelectorAll('[data-row-key]')].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map((e) => e.getAttribute('data-row-key')))].slice(0, 10));
    const rows0 = await page.evaluate(() => window.__rc2.rows());
    const byId = new Map(rows0.map((r) => [r.id, r]));
    const Q = mode === 'filter' ? 'K.K.' : 'Acme Corp.';
    const R = mode === 'filter' ? 'Co., Ltd.' : 'Zeta Corp.';
    const inRange = ids.filter((id) => byId.get(id).customer.includes(Q));
    console.log(mode, 'range ids', ids.join(','), '\n  hits in range', inRange.join(','));
    await (await L.cellLocator(page, ids[0], 'customer')).click();
    await (await L.cellLocator(page, ids[9], 'customer')).click({ modifiers: ['Shift'] });
    await page.keyboard.press('Control+h');
    await page.waitForSelector(L.F.repl);
    await page.click(L.F.check);
    await page.fill(L.F.query, Q);
    await L.waitCount(page);
    await page.fill(L.F.repl, R);
    console.log('  start', (await L.findState(page)).count);
    await page.evaluate(() => { window.__rc2.rowsChanges.length = 0; });
    for (let i = 0; i < inRange.length + 2; i++) {
      await (await L.btn(page, 'Replace')).click({ timeout: 2000 }).catch(() => {});
      await page.waitForTimeout(250);
    }
    const st = await L.findState(page);
    const changed = (await L.appState(page)).rowsChanges.flatMap((c) => c.changed).map((c) => c.id);
    const outside = changed.filter((id) => !ids.includes(id));
    console.log('  after repeated Replace:', st.count, st.msg, '| changed', changed.join(','), '| outside range:', outside.length);
    // fast double click on Replace (before parent re-render)
    console.log(logs.filter((l) => !/DevTools|HMR/.test(l)).join('\n'));
    await browser.close();
  }
})();
