const L = require('./lib.cjs');
async function ra(page, q, r) {
  if (!(await L.findState(page))) { await (await L.cellLocator(page, 'INQ-00001', 'subject')).click(); await page.keyboard.press('Control+h'); await page.waitForSelector(L.F.repl); }
  await page.fill(L.F.query, q); await L.waitCount(page);
  await page.fill(L.F.repl, r);
  await (await L.btn(page, 'Replace all')).click();
  await page.waitForFunction(() => /Replaced|Nothing/.test(document.querySelector('.ssg-find-bar-message')?.textContent || ''), null, { timeout: 10000 });
  return L.findState(page);
}
(async () => {
  await L.resetServer();
  const { browser, page, logs } = await L.open(process.argv[2] || '/');
  const initial = await L.serverRows();
  const kobe = initial.filter((r) => r.customer === 'Kobe Marine Supply').map((r) => r.id);
  const acme = initial.filter((r) => r.customer === 'Acme Corp.').map((r) => r.id);
  console.log('kobe', kobe.length, 'acme', acme.length);
  console.log('1', await ra(page, 'Kobe Marine Supply', 'Kobe Marine Co., Ltd.'));
  // fail
  await page.selectOption('[data-testid="sim"]', 'fail');
  await page.click('[data-testid="btn-save"]');
  await page.waitForFunction(() => /Save failed|Saved/.test(document.querySelector('[data-testid="app-message"]')?.textContent || ''), null, { timeout: 10000 });
  console.log('2 msg:', await page.textContent('[data-testid="app-message"]'), 'unsaved', (await L.appState(page)).unsavedRows, 'find', (await L.findState(page))?.count);
  // ok, and replace during the save wait
  await page.selectOption('[data-testid="sim"]', 'ok');
  await page.evaluate(() => { window.__rowsBeforeSave = window.__rc2.rows(); });
  await page.click('[data-testid="btn-save"]');
  await page.waitForTimeout(100);
  console.log('3 during save', await ra(page, 'Acme Corp.', 'Acme Corporation'));
  await page.waitForFunction(() => /Saved/.test(document.querySelector('[data-testid="app-message"]')?.textContent || ''), null, { timeout: 10000 });
  await page.waitForFunction(() => window.__rc2.refreshes > 0, null, { timeout: 10000 });
  await page.waitForTimeout(800);
  const st = await L.appState(page);
  console.log('4 msg', await page.textContent('[data-testid="app-message"]'), 'refreshes', st.refreshes, 'unsaved', st.unsavedRows, st.unsavedCells, 'unsaved ids sample', st.changes.slice(0, 3).map((c) => c.id + ':' + c.cols + ':' + c.row.customer + ' (orig ' + c.original.customer + ')'));
  const view = await page.evaluate(([kobe, acme]) => {
    const rows = window.__rc2.rows();
    const byId = new Map(rows.map((r) => [r.id, r]));
    return {
      newArray: rows !== window.__rowsBeforeSave,
      kobeVals: [...new Set(kobe.map((id) => byId.get(id).customer))],
      acmeVals: [...new Set(acme.map((id) => byId.get(id).customer))],
    };
  }, [kobe, acme]);
  console.log('5 client rows', view);
  const srv = await L.serverRows();
  const sById = new Map(srv.map((r) => [r.id, r]));
  console.log('6 server: kobe', [...new Set(kobe.map((id) => sById.get(id).customer))], 'acme', [...new Set(acme.map((id) => sById.get(id).customer))]);
  const log = await L.serverLog();
  console.log('7 server log', log.map((e) => ({ ok: e.ok, n: e.payload.rows.length, cols: [...new Set(e.payload.rows.flatMap((r) => r.columnKeys))], sample: e.payload.rows[0]?.row?.customer })));
  console.log('8 find after refresh', await L.findState(page));
  // replace again after refresh
  await page.evaluate(() => { window.__rc2.rowsChanges.length = 0; });
  console.log('9', await ra(page, 'Acme Corporation', 'ACME Corporation'));
  const st2 = await L.appState(page);
  const ch = st2.rowsChanges.flatMap((c) => c.changed);
  console.log('10 changed', ch.length, [...new Set(ch.flatMap((c) => Object.keys(c.after)))], 'unsaved', st2.unsavedRows, 'orig', st2.changes[0]?.original.customer, '->', st2.changes[0]?.row.customer);
  // marks visible in viewport on Kobe rows? (should be none)
  console.log('11 marks', await page.evaluate(() => [...document.querySelectorAll('.ssg-body-cell--unsaved')].map((c) => c.closest('[data-row-key]').getAttribute('data-row-key') + ':' + c.textContent).slice(0, 6)));
  await page.click('[data-testid="btn-save"]');
  await page.waitForFunction(() => window.__rc2.refreshes > 1, null, { timeout: 10000 });
  await page.waitForTimeout(800);
  const st3 = await L.appState(page);
  console.log('12 after 2nd save unsaved', st3.unsavedRows, 'msg', await page.textContent('[data-testid="app-message"]'));
  const srv2 = await L.serverRows();
  console.log('13 server acme', [...new Set(srv2.filter((r) => acme.includes(r.id)).map((r) => r.customer))]);
  // undo after refresh?
  await (await L.cellLocator(page, 'INQ-00001', 'subject')).click();
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(400);
  const st4 = await L.appState(page);
  console.log('14 undo after save+refresh: unsaved', st4.unsavedRows, 'acme now', await page.evaluate((acme) => [...new Set(window.__rc2.rows().filter((r) => acme.includes(r.id)).map((r) => r.customer))], acme));
  await L.shot(page, 'F-end.png', { clip: { x: 0, y: 0, width: 1400, height: 500 } });
  console.log('LOGS\n' + logs.filter((l) => !/DevTools|HMR/.test(l)).join('\n'));
  await browser.close();
})();
