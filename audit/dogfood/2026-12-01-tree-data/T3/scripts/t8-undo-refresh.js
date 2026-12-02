// Undo/redo across router.refresh() (rows replaced from the server), selection/active following on close, copy.
const L = require('./lib');

(async () => {
  await L.resetServer();
  const { browser, page, logs } = await L.launch({ clipboard: true });
  const out = [];
  page.on('dialog', (d) => d.accept());
  await L.openWbs(page);
  await page.evaluate(() => { window.__wbsGrid.setTreeRowOpen('T-0002', true); window.__wbsGrid.setTreeRowOpen('T-0003', true); window.__wbsGrid.setTreeRowOpen('T-0025', true); });
  await page.waitForTimeout(300);

  // --- close parent with active cell + range in children
  await L.clickCell(page, 'T-0005', 'effort');
  await page.keyboard.press('Shift+ArrowDown');
  out.push(`before close: active=${JSON.stringify(await L.activeInfo(page))} sel=${JSON.stringify(await page.evaluate(() => window.__wbsGrid.getSelection().range))}`);
  await page.evaluate(() => window.__wbsGrid.setTreeRowOpen('T-0003', false));
  await page.waitForTimeout(400);
  out.push(`after closing T-0003: active=${JSON.stringify(await L.activeInfo(page))} sel=${JSON.stringify(await page.evaluate(() => window.__wbsGrid.getSelection().range))}`);
  await page.evaluate(() => window.__wbsGrid.setTreeRowOpen('T-0003', true));
  await page.waitForTimeout(400);
  out.push(`after reopening T-0003: active=${JSON.stringify(await L.activeInfo(page))}`);
  // Range spanning T-0002..T-0004 then close T-0002
  await L.clickCell(page, 'T-0002', 'assignee');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowDown');
  const s0 = await page.evaluate(() => window.__wbsGrid.getSelection().range);
  await page.evaluate(() => window.__wbsGrid.setTreeRowOpen('T-0002', false));
  await page.waitForTimeout(400);
  out.push(`range r${s0.start.row}..r${s0.end.row} then close T-0002: active=${JSON.stringify(await L.activeInfo(page))} sel=${JSON.stringify(await page.evaluate(() => window.__wbsGrid.getSelection().range))}`);
  await page.evaluate(() => window.__wbsGrid.setTreeRowOpen('T-0002', true));
  await page.waitForTimeout(300);

  // --- copy range including parent aggregated cell
  await L.clickCell(page, 'T-0003', 'effort');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(300);
  out.push(`copied (T-0003 effort/progress + child): ${JSON.stringify(await page.evaluate(() => navigator.clipboard.readText()))}`);

  // --- Undo across refresh: edit -> save -> move T-0025 to phase 3 (refresh) -> Ctrl+Z
  await L.clickCell(page, 'T-0004', 'effort');
  await page.keyboard.type('7');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  await page.click('[data-testid=save]');
  await page.waitForTimeout(1500);
  out.push(`saved: ${await page.textContent('[data-testid=save-status]')}`);
  // delete T-0037 subtree via context menu (refresh)
  await page.evaluate(() => window.__wbsGrid.revealRow('T-0037'));
  await page.waitForTimeout(500);
  const nb = await L.cellBox(page, 'T-0037', 'name');
  await page.mouse.click(nb.x + nb.w / 2, nb.y + nb.h / 2, { button: 'right' });
  await page.waitForTimeout(300);
  await page.evaluate(() => [...document.querySelectorAll('[role^=menuitem]')].find((m) => /Delete task/.test(m.textContent)).setAttribute('data-pick', 'del'));
  await page.click('[data-pick="del"]');
  await page.waitForFunction(() => !document.querySelector('[data-row-key="T-0037"]'), null, { timeout: 10000 });
  await page.waitForTimeout(800);
  const srvBefore = await L.serverTasks();
  out.push(`after delete: server has T-0037? ${srvBefore.some((t) => t.id === 'T-0037')} rows=${srvBefore.length}`);
  // focus grid & undo
  await page.evaluate(() => window.__wbsGrid.revealRow('T-0001'));
  await page.waitForTimeout(400);
  await L.clickCell(page, 'T-0001', 'code');
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(600);
  const hasDeleted = await page.evaluate(() => !!document.querySelector('[data-row-key="T-0037"]'));
  const t4 = (await L.readDom(page)).find((d) => d.key === 'T-0004');
  const ch = await page.evaluate(() => { const c = window.__wbsGrid.getChanges(); return { rows: c.rowCount, keys: c.rows.map((r) => r.rowKey + ':' + r.columnKeys) }; });
  out.push(`after Ctrl+Z: deleted row T-0037 back in grid? ${hasDeleted}; T-0004 effort=${t4?.cells.effort}; changes=${JSON.stringify(ch)}`);
  // Move then undo
  await page.keyboard.press('Control+y');
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__wbsGrid.revealRow('T-0025'));
  await page.waitForTimeout(500);
  await L.clickCell(page, 'T-0025', 'name');
  const phases = srvBefore.filter((t) => t.parentId === null);
  await page.selectOption('[data-testid=move-to]', phases[2].id);
  await page.waitForTimeout(2500);
  const mv = (await L.serverTasks()).find((t) => t.id === 'T-0025');
  out.push(`moved T-0025 -> ${mv.parentId}; grid parent of T-0025 shows level ${await page.evaluate(() => document.querySelector('[data-row-key="T-0025"]')?.getAttribute('aria-level'))} viewIndex=${await page.evaluate(() => window.__wbsGrid.getViewRowIndex('T-0025'))}`);
  await L.clickCell(page, 'T-0001', 'code');
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(600);
  const vi = await page.evaluate(() => window.__wbsGrid.getViewRowIndex('T-0025'));
  const ch2 = await page.evaluate(() => { const c = window.__wbsGrid.getChanges(); return { rows: c.rowCount, keys: c.rows.map((r) => r.rowKey + ':' + r.columnKeys) }; });
  out.push(`after Ctrl+Z following move: T-0025 viewIndex=${vi}; changes=${JSON.stringify(ch2)}; rows in grid=${await page.evaluate(() => window.__wbsGrid.getExportData().rows.length)}`);
  out.push('--- console');
  out.push(...logs);
  console.log(out.join('\n'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
