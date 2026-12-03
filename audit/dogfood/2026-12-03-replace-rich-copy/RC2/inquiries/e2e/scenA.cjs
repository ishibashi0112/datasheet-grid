// A: customer rename with Replace / Replace all / undo / redo
const L = require('./lib.cjs');
(async () => {
  await L.resetServer();
  const { browser, page, logs } = await L.open('/');
  const initial = await L.serverRows();
  const Q = 'Yamada Shoji K.K.', R = 'Yamada Shoji Co., Ltd.';
  const expectedIds = initial.filter((r) => Object.values(r).some((v) => typeof v === 'string' && v.toLowerCase().includes(Q.toLowerCase()))).map((r) => r.id);
  console.log('expected matching rows', expectedIds.length, expectedIds.slice(0, 5));
  await (await L.cellLocator(page, 'INQ-00005', 'subject')).click();
  await page.keyboard.press('Control+h');
  await page.waitForSelector(L.F.repl);
  await page.keyboard.type(Q);
  await L.waitCount(page);
  console.log('after query', await L.findState(page));
  await page.click(L.F.repl);
  await page.keyboard.type(R);
  await (await L.btn(page, 'Replace')).click();
  await page.waitForTimeout(400);
  console.log('after Replace', await L.findState(page));
  let st = await L.appState(page);
  console.log('rowsChanges', st.rowsChanges.length, JSON.stringify(st.rowsChanges.map((c) => c.changed)).slice(0, 400));
  console.log('unsaved', st.unsavedRows, st.unsavedCells);
  const activeAfterReplace = await page.evaluate(() => { const a = document.querySelector('[aria-selected="true"]'); return a && a.closest('[data-row-key]')?.getAttribute('data-row-key') + ':' + a.getAttribute('data-ssg-col-key'); });
  console.log('selected after Replace', activeAfterReplace);
  await (await L.btn(page, 'Replace all')).click();
  await page.waitForFunction(() => /Replaced|Nothing/.test(document.querySelector('.ssg-find-bar-message')?.textContent || ''), null, { timeout: 10000 });
  console.log('after Replace all', await L.findState(page));
  st = await L.appState(page);
  console.log('rowsChanges calls', st.rowsChanges.length, st.rowsChanges.map((c) => c.changed.length));
  // validate
  const bad = [];
  const changedIds = new Set();
  for (const call of st.rowsChanges) for (const ch of call.changed) {
    changedIds.add(ch.id);
    for (const k of Object.keys(ch.after)) {
      if (k !== 'customer') bad.push(`unexpected col ${ch.id}.${k}`);
      else if (ch.after[k] !== ch.before[k].replace(Q, R)) bad.push(`bad value ${ch.id}: ${ch.before[k]} -> ${ch.after[k]}`);
    }
  }
  const missing = expectedIds.filter((id) => !changedIds.has(id));
  console.log('changed rows', changedIds.size, 'missing', missing.length, 'bad', bad.slice(0, 5));
  console.log('unsaved', st.unsavedRows, st.unsavedCells, 'cols', [...new Set(st.changes.flatMap((c) => c.cols))]);
  // marks on cells
  const marks = await page.evaluate(() => document.querySelectorAll('.ssg-body-cell--unsaved').length);
  console.log('visible unsaved marks', marks);
  await L.shot(page, 'A-after-replace-all.png', { clip: { x: 0, y: 0, width: 1400, height: 500 } });
  // Undo: Escape back to grid, Ctrl+Z
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  console.log('find bar after Esc:', await L.findState(page), 'active', await page.evaluate(() => document.activeElement?.className));
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(400);
  st = await L.appState(page);
  console.log('after undo 1: unsaved', st.unsavedRows, 'calls', st.rowsChanges.length, 'last changed', st.rowsChanges.at(-1).changed.length);
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(400);
  st = await L.appState(page);
  console.log('after undo 2: unsaved', st.unsavedRows);
  await page.keyboard.press('Control+y');
  await page.waitForTimeout(400);
  st = await L.appState(page);
  console.log('after redo: unsaved', st.unsavedRows);
  await page.keyboard.press('Control+Shift+z');
  await page.waitForTimeout(400);
  st = await L.appState(page);
  console.log('after redo2: unsaved', st.unsavedRows, 'cells', st.unsavedCells);
  const cur = await page.evaluate(() => window.__rc2.rows().filter((r) => r.customer.includes('Yamada')).map((r) => r.customer));
  console.log('customers with Yamada now', [...new Set(cur)], cur.length);
  console.log('JP scan', await L.scanJapaneseUi(page));
  console.log('LOGS\n' + logs.join('\n'));
  await browser.close();
})();
