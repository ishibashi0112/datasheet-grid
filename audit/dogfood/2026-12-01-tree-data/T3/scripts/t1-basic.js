// Initial tree, toggles (mouse / keyboard), scroll, expand/collapse all, state.
const L = require('./lib');

(async () => {
  await L.resetServer();
  const { browser, page, logs } = await L.launch();
  const out = [];
  const tasks = await L.serverTasks();
  const idx = L.indexTree(tasks);
  const depth = (id) => {
    let d = 0;
    let t = idx.byId.get(id);
    while (t.parentId) { d++; t = idx.byId.get(t.parentId); }
    return d;
  };
  const parents = tasks.filter((t) => idx.children.has(t.id));
  // defaultOpenDepth 1: rows with depth < 1 open, others closed.
  const closed = new Set(parents.filter((t) => depth(t.id) >= 1).map((t) => t.id));
  out.push(`tasks=${tasks.length} parents=${parents.length} roots=${idx.roots.length} maxDepth=${Math.max(...tasks.map((t) => depth(t.id)))}`);

  await L.openWbs(page);
  const check = async (label, opts) => {
    const exp = L.expectedView(tasks, closed, opts);
    const dom = await L.readDom(page);
    const p = L.compareView(dom, exp, opts);
    const rowcount = await page.evaluate(() => document.querySelector('[role=treegrid]').getAttribute('aria-rowcount'));
    out.push(`${label}: rendered=${dom.length} expectedTotal=${exp.rows.length} aria-rowcount=${rowcount} problems=${p.length}${p.length ? '\n   ' + p.slice(0, 8).join('\n   ') : ''}`);
    return exp;
  };
  let exp = await check('initial');
  const st0 = await L.gridState(page);
  out.push(`getState().closedTreeRows initially: ${st0.closedTreeRows === undefined ? 'undefined' : st0.closedTreeRows.length + ' keys'} (expected closed by default=${closed.size})`);

  // Click toggle of 2nd task (1.2)
  const target = exp.rows[2].id;
  const tg = await page.evaluate((k) => {
    const b = document.querySelector(`.ssg-body-row[data-row-key="${k}"] .ssg-tree-toggle`).getBoundingClientRect();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  }, target);
  await page.mouse.click(tg.x, tg.y);
  await page.waitForTimeout(400);
  closed.delete(target);
  exp = await check(`after click toggle ${target}`);
  out.push(`event log: ${await page.textContent('[data-testid=event-log]')}`);
  out.push(`active after toggle click: ${JSON.stringify(await L.activeInfo(page))}`);
  const st1 = await L.gridState(page);
  out.push(`closedTreeRows has ${target}? ${st1.closedTreeRows?.includes(target)}; size ${st1.closedTreeRows?.length}`);

  // Keyboard: select tree cell of row 4 (closed), Alt+Shift+Down opens
  const kt = exp.rows.find((r, i) => i > 3 && r.hasChildren && !r.open);
  await L.clickCell(page, kt.id, 'name');
  await page.keyboard.press('Alt+Shift+ArrowDown');
  await page.waitForTimeout(400);
  closed.delete(kt.id);
  exp = await check(`after Alt+Shift+Down on ${kt.id}`);
  out.push(`active: ${JSON.stringify(await L.activeInfo(page))}`);
  // Move down into child, then Alt+Shift+Up on child (leaf) -> ? then on parent closes
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Alt+Shift+ArrowUp');
  await page.waitForTimeout(400);
  exp = await check(`after ArrowDown + Alt+Shift+Up on child of ${kt.id}`);
  out.push(`active: ${JSON.stringify(await L.activeInfo(page))}  log: ${await page.textContent('[data-testid=event-log]')}`);
  // Alt+Shift+Up on a non-tree column of the parent
  await L.clickCell(page, kt.id, 'assignee');
  await page.keyboard.press('Alt+Shift+ArrowUp');
  await page.waitForTimeout(400);
  const dom2 = await L.readDom(page);
  const r2 = dom2.find((d) => d.key === kt.id);
  out.push(`Alt+Shift+Up on Owner column of ${kt.id}: aria-expanded=${r2?.expanded}`);
  // Now on tree col
  await L.clickCell(page, kt.id, 'name');
  await page.keyboard.press('Alt+Shift+ArrowUp');
  await page.waitForTimeout(400);
  closed.add(kt.id);
  exp = await check(`after Alt+Shift+Up on tree col ${kt.id}`);

  // Enter on tree cell should start editing (not toggle)
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  const editing = await page.evaluate(() => !!document.querySelector('.ssg-cell-editor-input'));
  out.push(`Enter on tree cell starts editor: ${editing}`);
  await page.keyboard.press('Escape');

  // Scroll down a lot and check
  await page.click('[data-testid=expand-all]');
  await page.waitForTimeout(500);
  closed.clear();
  exp = await check('after expand all');
  for (const top of [2000, 15000, 40000, 70000, 105000]) {
    await L.scrollTo(page, top);
    exp = await check(`expand all, scrollTop=${top}`);
  }
  // collapse all
  await page.click('[data-testid=collapse-all]');
  await page.waitForTimeout(500);
  for (const t of parents) closed.add(t.id);
  exp = await check('after collapse all');
  const st2 = await L.gridState(page);
  out.push(`after collapse all closedTreeRows size=${st2.closedTreeRows?.length} (parents=${parents.length})`);
  out.push(`scrollTop after collapse all: ${await page.evaluate(() => document.querySelector('.ssg-scroll-container').scrollTop)}`);
  out.push(`log (expand/collapse all should not log): ${await page.textContent('[data-testid=event-log]')}`);

  // Open a phase via toggle and check aggregates
  const ph = exp.rows[3].id;
  const tg2 = await page.evaluate((k) => {
    const b = document.querySelector(`.ssg-body-row[data-row-key="${k}"] .ssg-tree-toggle`).getBoundingClientRect();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  }, ph);
  await page.mouse.click(tg2.x, tg2.y);
  await page.waitForTimeout(400);
  closed.delete(ph);
  exp = await check(`after opening phase ${ph}`);
  // total row
  const total = await page.evaluate(() => [...document.querySelectorAll('.ssg-total-row .ssg-total-cell')].map((c) => `${c.getAttribute('data-ssg-col-key')}=${c.textContent}`).join(' | '));
  const leaves = tasks.filter((t) => !idx.children.has(t.id));
  const sumE = leaves.reduce((a, t) => a + (t.effort ?? 0), 0);
  const avgP = leaves.reduce((a, t) => a + (t.progress ?? 0), 0) / leaves.length;
  out.push(`total row: ${total}`);
  out.push(`expected total effort=${L.fmtEffort(sumE)} avg progress=${Math.round(avgP)}% leafCount=${leaves.length}`);
  await page.screenshot({ path: 'shots/t1-after.png' });

  out.push('--- console');
  out.push(...logs);
  console.log(out.join('\n'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
