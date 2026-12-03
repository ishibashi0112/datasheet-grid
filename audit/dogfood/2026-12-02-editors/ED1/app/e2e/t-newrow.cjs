const { open, shot, rowVal, editorState } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const out = [];
  await page.evaluate(() => { window.__failMode = 'never'; });
  const active = () => page.evaluate(() => { const g = window.__app.grid(); const a = g.getActiveCell(); const nr = document.querySelector('[data-ssg-new-row]'); return { a, nr: nr?.getAttribute('data-ssg-new-row'), rows: window.__app.rows().length }; });
  out.push('focusNewRow=' + await page.evaluate(() => window.__app.grid().focusNewRow()));
  await page.waitForTimeout(300);
  out.push('active: ' + JSON.stringify(await active()));
  await page.keyboard.type('1201');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(150);
  out.push('after day Tab: ' + JSON.stringify(await active()));
  await page.keyboard.press('F2');
  await page.keyboard.insertText('さとう');
  await page.waitForTimeout(300);
  out.push('staff opts: ' + JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[role="option"]')].slice(0, 4).map((o) => o.textContent))));
  await shot(page, 'newrow-staff-search');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(150);
  out.push('after staff Tab: ' + JSON.stringify(await active()));
  await page.keyboard.press('F2');
  await page.waitForTimeout(150);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(150);
  await page.keyboard.type('9'); await page.keyboard.press('Tab');
  await page.keyboard.type('1730'); await page.keyboard.press('Tab');
  await page.keyboard.type('100'); await page.keyboard.press('Tab');
  await page.waitForTimeout(150);
  out.push('after rest Tab: ' + JSON.stringify(await active()));
  await page.keyboard.press('Tab');
  await page.waitForTimeout(100);
  await page.keyboard.press('Control+;');
  await page.waitForTimeout(150);
  await page.keyboard.press('Tab');
  await page.keyboard.press('F2');
  await page.keyboard.insertText('オープン準備');
  await shot(page, 'newrow-draft-note');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(300);
  out.push('after note Tab: ' + JSON.stringify(await active()));
  out.push('last row: ' + JSON.stringify(await page.evaluate(() => window.__app.rows().at(-1))));
  const c = await page.evaluate(() => { const c = window.__app.grid().getChanges(); return { addedCount: c.addedCount, added: c.added.map((a) => a.row), rowCount: c.rowCount }; });
  out.push('changes: ' + JSON.stringify(c));
  await shot(page, 'newrow-added');
  // new row 2: set 区分 to 休日 then try start
  await page.keyboard.press('Tab'); // move to staff? we're at day of new row
  out.push('active now: ' + JSON.stringify(await active()));
  // undo the added row
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(200);
  out.push('after undo: rows=' + await page.evaluate(() => window.__app.rows().length) + ' changes=' + JSON.stringify(await page.evaluate(() => window.__app.grid().getChanges().addedCount)));
  await page.keyboard.press('Control+y');
  await page.waitForTimeout(200);
  out.push('after redo: rows=' + await page.evaluate(() => window.__app.rows().length) + ' changes=' + JSON.stringify(await page.evaluate(() => window.__app.grid().getChanges().addedCount)));
  // draft with kind holiday: start should be non-editable
  out.push('focusNewRow=' + await page.evaluate(() => window.__app.grid().focusNewRow()));
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); // to kind
  await page.keyboard.press('F2'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(100);
  out.push('kind hl: ' + await page.evaluate(() => document.querySelector('.ssg-select-editor-option--highlighted')?.textContent));
  await page.keyboard.press('Tab');
  await page.waitForTimeout(150);
  await page.keyboard.type('900');
  await page.waitForTimeout(150);
  out.push('start in holiday draft: editor=' + JSON.stringify(await editorState(page)) + ' active=' + JSON.stringify(await active()));
  await shot(page, 'newrow-holiday');
  await page.keyboard.press('Escape');
  // escape on new row discards draft
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  out.push('after Escape: ' + JSON.stringify(await active()));
  console.log(out.join('\n'));
  console.log(logs.filter(l => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
