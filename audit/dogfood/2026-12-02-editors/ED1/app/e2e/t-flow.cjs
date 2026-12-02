const { open, shot, rowVal, editorState, clickCell } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const out = [];
  await page.evaluate(() => { window.__failMode = 'never'; });
  const A = '2026-11-02-E1002', B = '2026-11-02-E1004';
  const chg = () => page.evaluate(() => {
    const c = window.__app.grid().getChanges();
    return { rowCount: c.rowCount, cellCount: c.cellCount, addedCount: c.addedCount, removedCount: c.removedCount,
      rows: c.rows.map((r) => ({ k: r.rowKey, cols: r.columnKeys, vals: Object.fromEntries(r.columnKeys.map((ck) => [ck, r.row[ck]])), orig: Object.fromEntries(r.columnKeys.map((ck) => [ck, r.original?.[ck]])) })),
      added: (c.added || []).map((a) => a.row), removed: (c.removed || []).map((a) => a.rowKey) };
  });
  await clickCell(page, A, 'start'); await page.keyboard.type('930'); await page.keyboard.press('Tab');
  await page.keyboard.type('1800'); await page.keyboard.press('Enter');
  await clickCell(page, B, 'approvedAt'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  await page.click('[role="dialog"] button[aria-label="2026-12-03"]');
  await page.locator('[role="dialog"] input').first().click(); await page.keyboard.press('Control+A'); await page.keyboard.type('1015'); await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  out.push('changes1: ' + JSON.stringify(await chg()));
  out.push('summary: ' + JSON.stringify(await page.evaluate(() => window.__app.summary())));
  await shot(page, 'flow-unsaved');
  // tooltip on unsaved cell
  const loc = page.locator(`[data-row-key="${A}"] [data-ssg-col-key="start"]`).first();
  await loc.hover(); await page.waitForTimeout(900);
  out.push('tooltip: ' + JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[role="tooltip"]')].map((t) => t.textContent))));
  await shot(page, 'flow-tooltip');
  // save fail
  await page.evaluate(() => { window.__failNext = true; });
  await page.click('[data-testid="save"]');
  await page.waitForTimeout(1200);
  out.push('after fail: ' + JSON.stringify(await chg()).slice(0, 200));
  out.push('notifications: ' + JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.mantine-Notification-root')].map((n) => n.innerText.replace(/\n/g, ' ')))));
  await shot(page, 'flow-save-failed');
  // save during-edit: click save, then immediately edit another cell
  await page.click('[data-testid="save"]');
  await page.waitForTimeout(100);
  await clickCell(page, A, 'rest'); await page.keyboard.type('130'); await page.keyboard.press('Enter');
  await page.waitForTimeout(1200);
  const log = await page.evaluate(() => window.__app.serverLog().map((e) => ({ ok: e.ok, update: e.payload.update.map((u) => ({ id: u.id, cols: u.columnKeys, start: u.row.start, end: u.row.end, rest: u.row.rest, approvedAt: u.row.approvedAt })) })));
  out.push('server log: ' + JSON.stringify(log));
  out.push('after save: ' + JSON.stringify(await chg()));
  out.push('server row A: ' + JSON.stringify(await page.evaluate((A) => window.__app.serverRow(A), A)));
  // undo the rest change and the end change
  await page.evaluate(() => window.__app.grid().focus());
  await page.keyboard.press('Control+z'); await page.waitForTimeout(150);
  out.push('undo1: ' + JSON.stringify(await chg()));
  await page.keyboard.press('Control+z'); await page.waitForTimeout(150);
  out.push('undo2: ' + JSON.stringify(await chg()));
  await page.keyboard.press('Control+y'); await page.waitForTimeout(150);
  out.push('redo: ' + JSON.stringify(await chg()));
  // new row
  const ok = await page.evaluate(() => window.__app.grid().focusNewRow());
  out.push('focusNewRow: ' + ok);
  await page.waitForTimeout(300);
  await shot(page, 'newrow-empty');
  await page.keyboard.type('1201');
  await page.waitForTimeout(200);
  await shot(page, 'newrow-calendar');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(150);
  out.push('draft after day: hasNewRow=' + JSON.stringify(await page.evaluate(() => document.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row'))));
  await page.keyboard.type('sasaki');
  await page.waitForTimeout(200);
  await page.keyboard.press('Escape');
  await page.keyboard.type('ささき');
  await page.waitForTimeout(300);
  out.push('staff editor: ' + JSON.stringify(await editorState(page)) + ' options=' + JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[role="option"]')].slice(0, 3).map((o) => o.textContent))));
  await page.keyboard.press('Tab');
  await page.waitForTimeout(150);
  await page.keyboard.type('zai'); // 区分 select typeahead? '在宅' label is Japanese
  await page.keyboard.press('Escape');
  await page.keyboard.press('Tab'); // skip kind
  await page.keyboard.type('9'); await page.keyboard.press('Tab');
  await page.keyboard.type('1730'); await page.keyboard.press('Tab');
  await page.keyboard.type('100'); await page.keyboard.press('Tab');
  await page.waitForTimeout(150);
  // approvedAt: Ctrl+; on draft
  await page.keyboard.press('Control+;');
  await page.waitForTimeout(150);
  await page.keyboard.press('Tab');
  await shot(page, 'newrow-draft');
  out.push('newrow state: ' + JSON.stringify(await page.evaluate(() => document.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row'))));
  await page.keyboard.type('opening shift');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(300);
  out.push('rows length=' + await page.evaluate(() => window.__app.rows().length) + ' last=' + JSON.stringify(await page.evaluate(() => window.__app.rows().at(-1))));
  out.push('changes after newrow: ' + JSON.stringify(await chg()));
  await page.click('[data-testid="save"]');
  await page.waitForTimeout(1200);
  const log2 = await page.evaluate(() => window.__app.serverLog().at(-1));
  out.push('server last: ' + JSON.stringify(log2));
  out.push('after save2: ' + JSON.stringify(await chg()));
  console.log(out.join('\n'));
  console.log(logs.filter(l => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
