// Editing leaves / parents, aggregates, total row, paste, Delete, undo, save, tree-cell editor position.
const L = require('./lib');

(async () => {
  await L.resetServer();
  const { browser, page, logs } = await L.launch({ clipboard: true });
  const out = [];
  let tasks = await L.serverTasks();
  const idx0 = L.indexTree(tasks);
  await L.openWbs(page);
  // Open phase 1 / task 1.1 (T-0002) and its subtask parent (T-0003)
  await page.evaluate(() => { window.__wbsGrid.setTreeRowOpen('T-0002', true); window.__wbsGrid.setTreeRowOpen('T-0003', true); });
  await page.waitForTimeout(400);
  const readRow = async (k) => (await L.readDom(page)).find((d) => d.key === k);
  const total = async () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.ssg-total-row .ssg-total-cell')].map((c) => [c.getAttribute('data-ssg-col-key'), c.textContent])));
  const localRows = async () => page.evaluate(() => null);

  const leaf = 'T-0004'; // 1.1.1.1 under T-0003 under T-0002 under T-0001
  const chain = ['T-0003', 'T-0002', 'T-0001'];
  const before = {};
  for (const k of chain) before[k] = (await readRow(k)).cells.effort;
  const t0 = await total();
  out.push(`before: leaf effort=${(await readRow(leaf)).cells.effort} ancestors=${JSON.stringify(before)} total=${t0.effort}`);

  // Type into leaf effort cell
  await L.clickCell(page, leaf, 'effort');
  await page.keyboard.type('10');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  const after = {};
  for (const k of chain) after[k] = (await readRow(k)).cells.effort;
  const t1 = await total();
  const leafOld = idx0.byId.get(leaf).effort;
  out.push(`after typing 10 into ${leaf} (was ${leafOld}): ancestors=${JSON.stringify(after)} total=${t1.effort}`);
  out.push(`  expected delta=${10 - leafOld}`);
  const unsavedCell = await page.evaluate((k) => document.querySelector(`.ssg-body-row[data-row-key="${k}"] [data-ssg-col-key=effort]`).className, leaf);
  out.push(`  leaf cell classes: ${unsavedCell}`);
  out.push(`  save button: ${await page.textContent('[data-testid=save]')}`);

  // Parent aggregated cell: try typing / F2 / Delete
  await L.clickCell(page, 'T-0003', 'effort');
  const pcell = await page.evaluate(() => {
    const c = document.querySelector('.ssg-body-row[data-row-key="T-0003"] [data-ssg-col-key=effort]');
    return { cls: c.className, ro: c.getAttribute('aria-readonly'), tip: c.getAttribute('data-ssg-tooltip') || c.querySelector('[data-ssg-tooltip]')?.getAttribute('data-ssg-tooltip') || null, title: c.getAttribute('title'), desc: c.getAttribute('aria-description') };
  });
  out.push(`parent agg cell: ${JSON.stringify(pcell)}`);
  await page.keyboard.type('5');
  await page.waitForTimeout(200);
  out.push(`  typing on parent agg cell opens editor? ${await page.evaluate(() => !!document.querySelector('.ssg-cell-editor-input'))}`);
  await page.keyboard.press('Escape');
  await page.keyboard.press('F2');
  await page.waitForTimeout(200);
  out.push(`  F2 on parent agg cell opens editor? ${await page.evaluate(() => !!document.querySelector('.ssg-cell-editor-input'))}`);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Delete');
  await page.waitForTimeout(200);
  out.push(`  after Delete on parent agg: ${(await readRow('T-0003')).cells.effort}`);
  // hover tooltip on parent agg cell
  const pb = await L.cellBox(page, 'T-0003', 'effort');
  await page.mouse.move(pb.x + pb.w / 2, pb.y + pb.h / 2);
  await page.waitForTimeout(900);
  out.push(`  tooltip on hover: ${await page.evaluate(() => document.querySelector('.ssg-tooltip')?.textContent ?? null)}`);
  await page.mouse.move(5, 5);

  // Parent's own value (Owner)
  await L.clickCell(page, 'T-0003', 'assignee');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  const selectOpen = await page.evaluate(() => [...document.querySelectorAll('[role=option]')].map((o) => o.textContent).slice(0, 4));
  out.push(`parent Owner editor options: ${JSON.stringify(selectOpen)}`);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  out.push(`  parent owner now: ${(await readRow('T-0003')).cells.assignee} (was ${idx0.byId.get('T-0003').assignee})`);

  // Tree cell editor position (F2 on name of level-2 parent T-0003 and leaf T-0004)
  for (const k of ['T-0003', 'T-0004']) {
    await L.clickCell(page, k, 'name');
    await page.keyboard.press('F2');
    await page.waitForTimeout(250);
    const pos = await page.evaluate((k) => {
      const inp = document.querySelector('.ssg-cell-editor-input');
      const cell = document.querySelector(`.ssg-body-row[data-row-key="${k}"] [data-ssg-col-key=name]`);
      const content = cell.lastElementChild;
      const ib = inp?.getBoundingClientRect();
      const cb = cell.getBoundingClientRect();
      const tb = content.getBoundingClientRect();
      return { inputLeft: ib && ib.x - cb.x, inputWidth: ib && ib.width, contentLeft: tb.x - cb.x, cellWidth: cb.width, value: inp?.value };
    }, k);
    out.push(`editor on ${k} name: ${JSON.stringify(pos)}`);
    await page.screenshot({ path: `shots/t2-editor-${k}.png`, clip: { x: 0, y: 100, width: 700, height: 300 } });
    await page.keyboard.press('Escape');
  }

  // Edit name of a leaf
  await L.clickCell(page, 'T-0004', 'name');
  await page.keyboard.press('F2');
  await page.keyboard.press('End');
  await page.keyboard.type(' v2');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  out.push(`leaf name now: ${(await readRow('T-0004')).cells.name}`);

  // Date: type a date into a leaf start
  await L.clickCell(page, 'T-0005', 'start');
  await page.keyboard.type('2026/03/20');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  out.push(`T-0005 start=${(await readRow('T-0005')).cells.start}; parent T-0003 start=${(await readRow('T-0003')).cells.start}; T-0001 start=${(await readRow('T-0001')).cells.start}; total start=${(await total()).start}`);

  // Checkbox
  await L.clickCell(page, 'T-0005', 'done');
  await page.keyboard.press('Space');
  await page.waitForTimeout(200);
  out.push(`T-0005 done aria-checked=${await page.evaluate(() => document.querySelector('.ssg-body-row[data-row-key="T-0005"] [data-ssg-col-key=done] [role=checkbox]').getAttribute('aria-checked'))}`);

  // Progress validation
  await L.clickCell(page, 'T-0006', 'progress');
  await page.keyboard.type('150');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  const inv = await page.evaluate(() => document.querySelector('.ssg-body-row[data-row-key="T-0006"] [data-ssg-col-key=progress]').className);
  out.push(`T-0006 progress=150 classes: ${inv}; parent T-0003 progress agg=${(await readRow('T-0003')).cells.progress}`);

  // Paste TSV across parent+children (rows T-0003 .. T-0007 effort column)
  const view = await L.readDom(page);
  const i3 = view.find((d) => d.key === 'T-0003').index;
  const keysBlock = view.filter((d) => d.index >= i3 && d.index < i3 + 5).map((d) => d.key);
  const effBefore = Object.fromEntries(view.filter((d) => keysBlock.includes(d.key)).map((d) => [d.key, d.cells.effort]));
  await page.evaluate(() => navigator.clipboard.writeText('1\n2\n3\n4\n5'));
  await L.clickCell(page, 'T-0003', 'effort');
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(400);
  const view2 = await L.readDom(page);
  const effAfter = Object.fromEntries(view2.filter((d) => keysBlock.includes(d.key)).map((d) => [d.key, d.cells.effort]));
  out.push(`paste 1..5 from T-0003 down: before=${JSON.stringify(effBefore)} after=${JSON.stringify(effAfter)}`);
  out.push(`  logs after paste: ${logs.slice(-2).join(' | ')}`);

  // Delete over a range including parent
  await L.clickCell(page, 'T-0002', 'effort');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Delete');
  await page.waitForTimeout(300);
  const view3 = await L.readDom(page);
  out.push(`after Delete range T-0002..: ${JSON.stringify(view3.filter((d) => d.index >= view3.find((x) => x.key === 'T-0002').index).slice(0, 5).map((d) => [d.key, d.cells.effort]))}`);

  // Undo x2
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  const view4 = await L.readDom(page);
  out.push(`after undo: ${JSON.stringify(view4.filter((d) => d.index >= view4.find((x) => x.key === 'T-0002').index).slice(0, 5).map((d) => [d.key, d.cells.effort]))}`);

  // Collapse T-0003 (has unsaved children): does parent show anything?
  await page.evaluate(() => window.__wbsGrid.setTreeRowOpen('T-0003', false));
  await page.waitForTimeout(300);
  const pr = await page.evaluate(() => {
    const rs = [...document.querySelectorAll('.ssg-body-row[data-row-key="T-0003"]')];
    return rs.map((r) => r.className + ' :: ' + [...r.querySelectorAll('.ssg-unsaved-mark, .ssg-body-cell--unsaved')].length).join(' || ');
  });
  out.push(`collapsed T-0003 with unsaved children: ${pr}`);
  await page.screenshot({ path: 'shots/t2-collapsed-unsaved.png' });
  await page.evaluate(() => window.__wbsGrid.setTreeRowOpen('T-0003', true));
  await page.waitForTimeout(300);

  // Save with failure first
  const changes = await page.evaluate(() => { const c = window.__wbsGrid.getChanges(); return { rowCount: c.rowCount, cellCount: c.cellCount, keys: c.rows.map((r) => r.rowKey + ':' + r.columnKeys.join('+')) }; });
  out.push(`getChanges: ${JSON.stringify(changes)}`);
  await page.check('[data-testid=fail]');
  await page.click('[data-testid=save]');
  await page.waitForTimeout(1500);
  out.push(`save with failure: status="${await page.textContent('[data-testid=save-status]')}" button="${await page.textContent('[data-testid=save]')}"`);
  await page.uncheck('[data-testid=fail]');
  await page.click('[data-testid=save]');
  await page.waitForTimeout(1500);
  out.push(`save ok: status="${await page.textContent('[data-testid=save-status]')}" button="${await page.textContent('[data-testid=save]')}"`);
  const unsavedLeft = await page.evaluate(() => document.querySelectorAll('.ssg-body-cell--unsaved').length);
  out.push(`unsaved cells left: ${unsavedLeft}`);
  tasks = await L.serverTasks();
  const srv = new Map(tasks.map((t) => [t.id, t]));
  out.push(`server: T-0004=${JSON.stringify(srv.get('T-0004'))}`);
  out.push(`server: T-0003=${JSON.stringify(srv.get('T-0003'))}`);
  out.push(`server: T-0005 start=${srv.get('T-0005').start} done=${srv.get('T-0005').done}`);

  // Verify aggregates vs server data now
  const st = await L.gridState(page);
  const closed = new Set(st.closedTreeRows);
  const exp = L.expectedView(tasks, closed);
  const p = L.compareView(await L.readDom(page), exp);
  out.push(`compare after save: problems=${p.length} ${p.slice(0, 6).join(' / ')}`);
  await page.screenshot({ path: 'shots/t2-after-save.png' });
  out.push('--- console');
  out.push(...logs);
  console.log(out.join('\n'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
