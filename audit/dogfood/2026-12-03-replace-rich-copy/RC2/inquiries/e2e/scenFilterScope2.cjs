const L = require('./lib.cjs');
(async () => {
  await L.resetServer();
  const { browser, page, logs } = await L.open('/');
  await page.fill('input[placeholder="Filter all columns"]', 'K.K.');
  await page.waitForTimeout(800);
  const ids = await page.evaluate(() => [...new Set([...document.querySelectorAll('[data-row-key]')].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map((e) => e.getAttribute('data-row-key')))].slice(0, 4));
  await (await L.cellLocator(page, ids[0], 'customer')).click();
  await (await L.cellLocator(page, ids[3], 'customer')).click({ modifiers: ['Shift'] });
  await page.keyboard.press('Control+h');
  await page.waitForSelector(L.F.repl);
  await page.click(L.F.check);
  await page.fill(L.F.query, 'K.K.');
  await L.waitCount(page);
  await page.fill(L.F.repl, 'Co., Ltd.');
  console.log('range', ids.join(','), 'start', JSON.stringify(await L.findState(page)));
  await page.evaluate(() => { window.__rc2.rowsChanges.length = 0; });
  for (let i = 0; i < 6; i++) {
    const b = await L.btn(page, 'Replace');
    const dis = await b.evaluate((e) => e.disabled || e.getAttribute('aria-disabled'));
    await b.click({ timeout: 1500 }).catch((e) => console.log('  click failed', e.message.split('\n')[0]));
    await page.waitForTimeout(300);
    const st = await L.findState(page);
    const ch = (await L.appState(page)).rowsChanges.flatMap((c) => c.changed).map((c) => c.id);
    console.log(` click ${i + 1} (disabled before=${dis}): count=${st.count} msg=${st.msg} inSel=${st.inSel} overlays=${await page.evaluate(() => document.querySelectorAll('.ssg-find-scope-overlay').length)} changed=${ch.join(',')}`);
  }
  await L.shot(page, 'filter-scope-end.png', { clip: { x: 0, y: 90, width: 1400, height: 400 } });
  await browser.close();
})();
