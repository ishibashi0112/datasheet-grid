const { open, shot, rowVal, editorState, clickCell } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const out = [];
  const pl = await page.evaluate(() => window.__app.rows().filter((r) => r.kind === 'paid_leave').slice(0, 3).map((r) => r.id));
  out.push('paid leave rows: ' + JSON.stringify(pl));
  const P = pl[0];
  await clickCell(page, P, 'note');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  out.push('editor: ' + JSON.stringify(await page.evaluate(() => ({ lb: !!document.querySelector('[role="listbox"]'), opts: [...document.querySelectorAll('[role="option"]')].map((o) => o.textContent), hl: document.querySelector('.ssg-select-editor-option--highlighted')?.textContent }))));
  await shot(page, 'efr-select');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  out.push('after select: ' + JSON.stringify(await rowVal(page, P, 'note')));
  // typeahead (Japanese can't type) - Delete clears
  await clickCell(page, P, 'note');
  await page.keyboard.press('Delete');
  await page.waitForTimeout(150);
  out.push('Delete on select note -> ' + JSON.stringify(await rowVal(page, P, 'note')));
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(150);
  // change a work row kind to paid_leave, note '研修'
  const W = await page.evaluate(() => window.__app.rows().find((r) => r.kind === 'work' && r.note === '研修').id);
  await clickCell(page, W, 'kind');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  await page.locator('[role="option"]', { hasText: '有休' }).click();
  await page.waitForTimeout(200);
  out.push(`W ${W} kind -> ${await rowVal(page, W, 'kind')} start=${await rowVal(page, W, 'start')} note=${await rowVal(page, W, 'note')}`);
  await clickCell(page, W, 'note');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  out.push('W note editor: ' + JSON.stringify(await page.evaluate(() => ({ lb: !!document.querySelector('[role="listbox"]'), hl: document.querySelector('.ssg-select-editor-option--highlighted')?.textContent ?? null }))));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  out.push('W note after Enter without change: ' + JSON.stringify(await rowVal(page, W, 'note')));
  // start of W now not editable but still has value
  await clickCell(page, W, 'start');
  await page.keyboard.press('Delete');
  await page.waitForTimeout(150);
  out.push('W start Delete (non-editable) -> ' + JSON.stringify(await rowVal(page, W, 'start')));
  // text editing then external kind change
  const W2 = await page.evaluate(() => window.__app.rows().find((r) => r.kind === 'work' && r.note === '').id);
  await clickCell(page, W2, 'note');
  await page.keyboard.type('abc');
  await page.waitForTimeout(100);
  await page.evaluate((W2) => window.__app.grid().applyRows((prev) => prev.map((r) => r.id === W2 ? { ...r, kind: 'paid_leave' } : r), { undoable: false }), W2);
  await page.waitForTimeout(300);
  out.push('after external kind change while editing: editor=' + JSON.stringify(await editorState(page)) + ' note=' + JSON.stringify(await rowVal(page, W2, 'note')) + ' focus=' + await page.evaluate(() => document.activeElement?.className));
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(100);
  out.push('keys still work? active=' + JSON.stringify(await page.evaluate(() => window.__app.grid().getActiveCell())));
  // Ctrl+D on note across mixed rows: select W2 (now select) row and below
  // paste text 'foo' into paid_leave note (select, clipboard value)
  await page.evaluate((t) => navigator.clipboard.writeText(t), '午後半休');
  await clickCell(page, P, 'note');
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(150);
  out.push('paste 午後半休 into select note -> ' + JSON.stringify(await rowVal(page, P, 'note')));
  await page.evaluate((t) => navigator.clipboard.writeText(t), 'なんでも');
  await clickCell(page, P, 'note');
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(150);
  out.push('paste なんでも into select note -> ' + JSON.stringify(await rowVal(page, P, 'note')));
  // copy select note -> text
  // Multi-row fill: Ctrl+D from text row (value '早退予定') down over a paid leave row
  // find adjacent work then paid_leave rows
  const pair = await page.evaluate(() => { const rs = window.__app.rows(); for (let i = 1; i < rs.length; i++) if (rs[i].kind === 'paid_leave' && rs[i - 1].kind !== 'paid_leave') return [i - 1, i, rs[i - 1].note, rs[i].note]; });
  out.push('pair: ' + JSON.stringify(pair));
  await page.evaluate(() => window.__app.grid().applyRows((prev) => prev, { undoable: false }));
  await page.evaluate(([a, b]) => { const g = window.__app.grid(); const c = g.getColIndex('note'); g.selectRange({ start: { row: a, col: c }, end: { row: b, col: c } }, { scrollIntoView: true }); g.focus(); }, pair);
  await page.keyboard.press('Control+d');
  await page.waitForTimeout(200);
  out.push('Ctrl+D note text->select row: ' + JSON.stringify(await page.evaluate(([a, b]) => window.__app.rows().slice(a, b + 1).map((r) => `${r.kind}:${r.note}`), pair)));
  console.log(out.join('\n'));
  console.log(logs.filter(l => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
