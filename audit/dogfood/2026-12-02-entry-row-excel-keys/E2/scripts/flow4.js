// router.refresh() (Reload button / external edit) while a draft and unsaved changes exist.
const { open, reset, debug, SHOTS, printLogs, state, cell, addExpense } = require('./lib');
const sum = (s) => ({ rowsLen: s.rowsLen, newRow: s.newRow, bar: s.bar, active: s.active && `${s.active.row?.slice(0, 9)}/${s.active.col}`, rows: s.changes.rows.map((c) => `${c.rowKey.slice(0, 9)}:${c.columnKeys.join('+')}`), added: s.changes.added.map((a) => `${a.rowKey.slice(0, 8)} ${a.row.description}`) });
(async () => {
  for (const sync of ['applyRows', 'setRows']) {
    console.log('\n######## sync =', sync);
    await reset('never');
    const { browser, page, logs } = await open({ path: sync === 'setRows' ? '/?sync=setRows' : '/' });
    const k = page.keyboard;
    await addExpense(page, { date: '2026-11-30', cat: 't', desc: 'Added A', amount: 100 });
    await cell(page, 'exp-00999', 'memo').click();
    await k.press('F2'); await k.type('my memo'); await k.press('Enter');
    // external edits by "another user": a row I edited (other column) and a row I did not touch
    await debug({ action: 'externalEdit', id: 'exp-00999', patch: { description: 'Changed by 経理部' } });
    await debug({ action: 'externalEdit', id: 'exp-00995', patch: { amount: 77777 } });
    // draft in the new row (editor closed)
    await page.evaluate(() => window.__grid.focusNewRow());
    await k.press('Tab'); await k.press('Tab');
    await k.type('Draft B'); await k.press('Tab');
    console.log('before reload (draft, not editing)', JSON.stringify(sum(await state(page))));
    // Reload by keyboard shortcut is not possible; click Reload (focus leaves grid -> commits draft?)
    await page.click('[data-testid=reload]');
    await page.waitForTimeout(1500);
    const s = await state(page);
    console.log('after Reload button', JSON.stringify(sum(s)));
    const r999 = await page.evaluate(() => window.__rows.find((r) => r.id === 'exp-00999'));
    const r995 = await page.evaluate(() => window.__rows.find((r) => r.id === 'exp-00995'));
    console.log('exp-00999', r999.description, '|', r999.memo, ' exp-00995 amount', r995.amount);
    // Now: refresh triggered programmatically while the draft editor is open (simulates another trigger: e.g. revalidation/interval)
    await page.evaluate(() => window.__grid.focusNewRow());
    await k.press('Tab'); await k.press('Tab');
    await k.type('Draft C (editing)');
    console.log('editing draft C', JSON.stringify(sum(await state(page))));
    await debug({ action: 'externalEdit', id: 'exp-00990', patch: { memo: 'ext2' } });
    // trigger router.refresh() without moving focus: dispatch a click on the Reload button via JS (no focus change)
    await page.evaluate(() => document.querySelector('[data-testid=reload]').dispatchEvent(new MouseEvent('click', { bubbles: true })));
    await page.waitForTimeout(1500);
    console.log('after refresh while editing', JSON.stringify(sum(await state(page))), 'focus', (await state(page)).focus);
    const editorVal = await page.evaluate(() => document.querySelector('.ssg-cell-editor-input')?.value ?? null);
    console.log('editor value still', editorVal);
    await k.press('Enter');
    await page.waitForTimeout(200);
    console.log('after Enter', JSON.stringify(sum(await state(page))));
    const r990 = await page.evaluate(() => window.__rows.find((r) => r.id === 'exp-00990'));
    console.log('exp-00990 memo', r990.memo);
    await page.screenshot({ path: `${SHOTS}/f4-${sync}.png` });
    printLogs(logs, (l) => l.type !== 'info' && !l.text.includes('HMR') && !l.text.includes('Fast Refresh'));
    await browser.close();
  }
})();
