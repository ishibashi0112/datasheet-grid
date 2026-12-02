const { open, cell, row, editorInfo, BASE } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/');
  const log = (...a) => console.log(...a);
  const unsaved = () => page.locator('[data-testid="unsaved"]').innerText();
  const marks = () => page.locator('.ssg-body-cell--unsaved').count();
  // edits
  await (await cell(page, 1, 'time')).click();
  await page.keyboard.type('930');
  await page.keyboard.press('Enter');
  await (await cell(page, 1, 'tags')).click();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown'); // Internal
  await page.keyboard.press('ArrowDown'); // Billable
  await page.keyboard.press('Space');
  await page.keyboard.press('Enter');
  await (await cell(page, 2, 'attendees')).click();
  await page.keyboard.type('smith');
  await page.waitForTimeout(250);
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Space');
  await page.keyboard.press('Enter');
  await (await cell(page, 2, 'approvedAt')).click();
  await page.keyboard.press('Enter');
  await page.locator('.ssg-date-editor-popover [aria-label="2026-10-20"]').click();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  log('r1', JSON.stringify(await row(page, 1)));
  log('r2', JSON.stringify(await row(page, 2)));
  log('unsaved', await unsaved(), 'marks', await marks());
  // 1) failing save
  await page.locator('[data-testid="fail-next"]').check();
  await page.locator('[data-testid="save"]').click();
  await page.waitForFunction(() => !document.querySelector('[data-testid="status"]').textContent.includes('Saving'));
  log('status', await page.locator('[data-testid="status"]').innerText(), '| unsaved', await unsaved(), 'marks', await marks());
  // 2) success save, while waiting edit memo r3
  await page.locator('[data-testid="fail-next"]').uncheck();
  await page.locator('[data-testid="save"]').click();
  await (await cell(page, 3, 'memo')).click();
  await page.keyboard.type('edited while saving');
  await page.keyboard.press('Enter');
  await (await cell(page, 1, 'tags')).click(); // re-edit r1 tags while waiting
  await page.keyboard.press('Enter');
  await page.keyboard.press('End');
  await page.keyboard.press('Space');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('[data-testid="status"]').textContent.startsWith('Saved'));
  await page.waitForTimeout(1500); // router.refresh
  log('status', await page.locator('[data-testid="status"]').innerText(), '| unsaved', await unsaved(), 'marks', await marks());
  const saves = await page.evaluate(() => window.__saves);
  log('saves', saves.length, JSON.stringify(saves.map((s) => [s.status, s.payload.changes.map((c) => ({ id: c.id, keys: c.columnKeys, vals: Object.fromEntries(c.columnKeys.map((k) => [k, c.row[k]])) }))])));
  const srv = await (await page.request.get(BASE + '/api/log')).json();
  log('server log problems', JSON.stringify(srv.map((l) => l.problems)));
  const db = await (await page.request.get(BASE + '/api/expenses')).json();
  const pick = (r) => JSON.stringify({ time: r.time, tags: r.tags, attendees: r.attendees, approvedAt: r.approvedAt, memo: r.memo });
  for (const id of [1, 2, 3]) log(`#${id} db`, pick(db[id - 1]), '\n    ui', pick(await row(page, id)));
  const ch = await page.evaluate(() => window.__grid.getChanges());
  log('changes after', JSON.stringify(ch.rows.map((r) => [r.rowKey, r.columnKeys, r.columnKeys.map((k) => [r.original[k], r.row[k]])])));
  log('rowsChanges count', await page.evaluate(() => window.__rowsChanges.length));
  // 3) save remaining
  await page.locator('[data-testid="save"]').click();
  await page.waitForFunction(() => document.querySelector('[data-testid="status"]').textContent.startsWith('Saved') && !document.querySelector('[data-testid="save"]').textContent.includes('…'));
  await page.waitForTimeout(1500);
  log('final unsaved', await unsaved(), 'marks', await marks());
  const db2 = await (await page.request.get(BASE + '/api/expenses')).json();
  for (const id of [1, 3]) log(`#${id} db`, pick(db2[id - 1]), '\n    ui', pick(await row(page, id)));
  // undo after save
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(200);
  log('after undo unsaved', await unsaved(), JSON.stringify((await row(page, 1)).tags));
  console.log(logs.join('\n'));
  await browser.close();
})();
