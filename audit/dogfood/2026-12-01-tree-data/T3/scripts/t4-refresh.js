// router.refresh() with new rows arrays: reload, add, delete, move; navigation; persistence.
const L = require('./lib');

(async () => {
  await L.resetServer();
  const { browser, page, logs } = await L.launch();
  const out = [];
  page.on('dialog', (d) => d.accept());
  await L.openWbs(page);
  const check = async (label) => {
    const tasks = await L.serverTasks();
    const st = await L.gridState(page);
    const exp = L.expectedView(tasks, new Set(st.closedTreeRows));
    const dom = await L.readDom(page);
    const p = L.compareView(dom, exp);
    out.push(`${label}: rendered=${dom.length} expected=${exp.rows.length} problems=${p.length}${p.length ? '\n   ' + p.slice(0, 6).join('\n   ') : ''}`);
    return { tasks, exp, dom, st };
  };
  await page.evaluate(() => { window.__wbsGrid.setTreeRowOpen('T-0002', true); window.__wbsGrid.setTreeRowOpen('T-0003', true); });
  await page.waitForTimeout(300);
  await L.scrollTo(page, 0);
  await L.clickCell(page, 'T-0005', 'effort');
  const sel0 = await page.evaluate(() => window.__wbsGrid.getSelection());
  out.push(`before reload: active=${JSON.stringify(await L.activeInfo(page))} closed=${(await L.gridState(page)).closedTreeRows.length}`);

  // A. Reload (router.refresh, same content new array)
  await page.click('[data-testid=reload]');
  await page.waitForTimeout(1500);
  await check('A. after Reload');
  out.push(`   active=${JSON.stringify(await L.activeInfo(page))} selection=${JSON.stringify(await page.evaluate(() => window.__wbsGrid.getSelection()))} (before ${JSON.stringify(sel0)})`);

  // C. Add subtask under T-0003
  await L.clickCell(page, 'T-0003', 'name');
  await page.click('[data-testid=add-subtask]');
  await page.waitForFunction(() => document.querySelectorAll('[data-row-key^="T-N"]').length > 0, null, { timeout: 10000 });
  await page.waitForTimeout(800);
  let r = await check('C. after add subtask under T-0003');
  const newRow = r.tasks.find((t) => t.id.startsWith('T-N'));
  out.push(`   new row ${newRow.id} parent=${newRow.parentId} code=${newRow.code}; active=${JSON.stringify(await L.activeInfo(page))} focused=${await page.evaluate(() => document.activeElement?.className)}`);
  out.push(`   events: ${JSON.stringify(await page.evaluate(() => window.__treeEvents))}`);
  await page.screenshot({ path: 'shots/t4-added.png' });

  // Type a name into the new row directly (active cell should be its name)
  await page.keyboard.type('Write release notes');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  const nr = (await L.readDom(page)).find((d) => d.key === newRow.id);
  out.push(`   typed into new row: name="${nr?.cells.name}"`);

  // D. Add subtask under a leaf T-0004 (leaf becomes parent)
  await L.clickCell(page, 'T-0004', 'name');
  await page.click('[data-testid=add-subtask]'); // will save pending change first
  await page.waitForFunction(() => new Set([...document.querySelectorAll('[data-row-key^="T-N"]')].map((e) => e.getAttribute('data-row-key'))).size > 1, null, { timeout: 10000 });
  await page.waitForTimeout(800);
  r = await check('D. after add subtask under leaf T-0004');
  const d4 = r.dom.find((d) => d.key === 'T-0004');
  out.push(`   T-0004 now: expanded=${d4?.expanded} effort=${d4?.cells.effort} progress=${d4?.cells.progress}; active=${JSON.stringify(await L.activeInfo(page))}`);
  out.push(`   T-0004 in closedTreeRows? ${r.st.closedTreeRows.includes('T-0004')}`);

  // E. Delete T-0003 (via context menu) while active cell + range are on its children
  await L.clickCell(page, 'T-0005', 'assignee');
  await page.keyboard.press('Shift+ArrowDown');
  out.push(`   before delete: active=${JSON.stringify(await L.activeInfo(page))} sel=${JSON.stringify(await page.evaluate(() => window.__wbsGrid.getSelection()))}`);
  const nb = await L.cellBox(page, 'T-0003', 'name');
  await page.mouse.click(nb.x + nb.w / 2, nb.y + nb.h / 2, { button: 'right' });
  await page.waitForTimeout(400);
  const ctxItems = await page.evaluate(() => [...document.querySelectorAll('[role^=menuitem]')].map((m) => m.textContent.trim()));
  out.push(`   context menu items: ${JSON.stringify(ctxItems)}`);
  await page.evaluate(() => [...document.querySelectorAll('[role^=menuitem]')].find((m) => /Delete task/.test(m.textContent)).setAttribute('data-pick', 'del'));
  await page.click('[data-pick="del"]');
  try {
    await page.waitForFunction(() => !document.querySelector('[data-row-key="T-0003"]'), null, { timeout: 10000 });
  } catch (e) {
    out.push('   DELETE did not land: status=' + (await page.textContent('[data-testid=save-status]')));
    console.log(out.join('\n')); console.log(logs.join('\n')); process.exit(1);
  }
  await page.waitForTimeout(800);
  r = await check('E. after delete T-0003 (+children)');
  out.push(`   active=${JSON.stringify(await L.activeInfo(page))} selection=${JSON.stringify(await page.evaluate(() => window.__wbsGrid.getSelection()))}`);
  out.push(`   closedTreeRows contains deleted? ${r.st.closedTreeRows.filter((k) => !r.tasks.some((t) => t.id === k)).join(',') || 'none'}`);

  // F. Move T-0025 (task 1.2, has children) to phase 3, with T-0025 open
  await page.evaluate(() => window.__wbsGrid.setTreeRowOpen('T-0025', true));
  await page.waitForTimeout(300);
  await L.clickCell(page, 'T-0025', 'name');
  const phases = r.tasks.filter((t) => t.parentId === null);
  const target = phases[2];
  await page.selectOption('[data-testid=move-to]', target.id);
  await page.waitForFunction((pid) => {
    const g = window.__wbsGrid;
    return true;
  }, target.id);
  await page.waitForTimeout(2000);
  r = await check(`F. after move T-0025 to ${target.id}`);
  const moved = r.tasks.find((t) => t.id === 'T-0025');
  out.push(`   server parent=${moved.parentId}; open? ${!r.st.closedTreeRows.includes('T-0025')}; viewIndex=${await page.evaluate(() => window.__wbsGrid.getViewRowIndex('T-0025'))}; active=${JSON.stringify(await L.activeInfo(page))}`);
  out.push(`   target phase ${target.id} open? ${!r.st.closedTreeRows.includes(target.id)}`);

  // G. Navigate away and back (Link)
  await page.waitForTimeout(600); // let prefs save (debounce)
  const closedBefore = (await L.gridState(page)).closedTreeRows.slice().sort();
  await page.click('[data-testid=nav-reports]');
  await page.waitForSelector('[data-testid=report-summary]');
  out.push(`G. reports: ${await page.textContent('[data-testid=report-summary]')}`);
  await page.click('[data-testid=back-to-wbs]');
  await page.waitForSelector('.ssg-tree-cell');
  await page.waitForFunction(() => !!window.__wbsGrid);
  await page.waitForTimeout(800);
  const closedAfter = (await L.gridState(page)).closedTreeRows.slice().sort();
  out.push(`   open state restored after Link back: ${JSON.stringify(closedBefore) === JSON.stringify(closedAfter)} (${closedBefore.length} vs ${closedAfter.length})`);
  await check('G. after navigate back');
  // browser back/forward
  await page.click('[data-testid=nav-home]');
  await page.waitForTimeout(800);
  await page.goBack();
  await page.waitForSelector('.ssg-tree-cell');
  await page.waitForTimeout(800);
  const closedAfter2 = (await L.gridState(page)).closedTreeRows.slice().sort();
  out.push(`   open state after browser back: ${JSON.stringify(closedBefore) === JSON.stringify(closedAfter2)}`);

  // H. Full reload
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-tree-cell');
  await page.waitForFunction(() => !!window.__wbsGrid);
  await page.waitForTimeout(500);
  const closedAfter3 = (await L.gridState(page)).closedTreeRows.slice().sort();
  out.push(`H. open state after full reload: ${JSON.stringify(closedBefore) === JSON.stringify(closedAfter3)}`);
  await check('H. after full reload');

  out.push('--- console');
  out.push(...logs);
  console.log(out.join('\n'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
