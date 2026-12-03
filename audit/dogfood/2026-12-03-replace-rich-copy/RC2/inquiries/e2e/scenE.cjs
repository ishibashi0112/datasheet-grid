const L = require('./lib.cjs');
(async () => {
  await L.resetServer();
  const { browser, page, logs } = await L.open('/', { dsf: 1 });
  const initial = await L.serverRows();
  // 1) check without range
  await (await L.cellLocator(page, 'INQ-00003', 'customer')).click();
  await page.keyboard.press('Control+h');
  await page.waitForSelector(L.F.repl);
  await page.keyboard.type('K.K.');
  await L.waitCount(page);
  await page.click(L.F.check);
  await page.waitForTimeout(300);
  console.log('check w/o range:', await L.findState(page));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  console.log('bar after Esc on checkbox:', await L.findState(page));
  // 2) range ID..customer rows 1..14 (includes pinned col)
  await (await L.cellLocator(page, 'INQ-00001', 'id')).click();
  await (await L.cellLocator(page, 'INQ-00014', 'customer')).click({ modifiers: ['Shift'] });
  const expected = initial.slice(0, 14).filter((r) => /k\.k\./i.test(r.customer) || /k\.k\./i.test(r.subject)).length;
  console.log('expected hits in range', expected);
  await page.keyboard.press('Control+h');
  await page.waitForSelector(L.F.repl);
  console.log('reopen state', await L.findState(page));
  await L.waitCount(page);
  console.log('count before check', await L.findState(page));
  await page.click(L.F.check);
  await page.waitForTimeout(400);
  await page.fill(L.F.query, 'K.K.');
  await L.waitCount(page);
  console.log('after check', await L.findState(page));
  const overlay = await page.evaluate(() => [...document.querySelectorAll('.ssg-find-scope-overlay')].map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, pane: e.closest('[data-pane]')?.getAttribute('data-pane'), bg: getComputedStyle(e).backgroundColor }; }));
  console.log('overlay', overlay);
  // move focus into grid so selection is visible? Keep as is.
  await L.shot(page, 'E-inselection.png', { clip: { x: 0, y: 90, width: 1400, height: 560 } });
  await page.fill(L.F.repl, 'Co., Ltd.');
  await page.evaluate(() => { window.__rc2.rowsChanges.length = 0; });
  await (await L.btn(page, 'Replace all')).click();
  await page.waitForTimeout(600);
  console.log('after replace all in selection', await L.findState(page));
  const st = await L.appState(page);
  const changed = st.rowsChanges.flatMap((c) => c.changed);
  console.log('changed rows', changed.map((c) => c.id + ':' + Object.keys(c.after).join(',')));
  await L.shot(page, 'E-after.png', { clip: { x: 0, y: 90, width: 1400, height: 560 } });
  // the scope after replacing - does it stay? then sort via column menu or filter
  await page.fill('input[placeholder="Filter all columns"]', 'Nagoya');
  await page.waitForTimeout(800);
  console.log('after global filter', await L.findState(page), 'overlays', await page.evaluate(() => document.querySelectorAll('.ssg-find-scope-overlay').length));
  console.log('LOGS\n' + logs.filter((l) => !/DevTools|HMR/.test(l)).join('\n'));
  await browser.close();
})();
