// Column filters on aggregated columns, global filter on aggregated text.
const L = require('./lib');

(async () => {
  await L.resetServer();
  const { browser, page, logs } = await L.launch();
  const out = [];
  const tasks = await L.serverTasks();
  const idx = L.indexTree(tasks);
  await L.openWbs(page);
  const openMenu = async (col) => {
    const h = await page.evaluate((col) => { const r = document.querySelector(`[role=columnheader][data-ssg-col-key=${col}]`).getBoundingClientRect(); return { x: r.x + 20, y: r.y + r.height / 2 }; }, col);
    await page.mouse.move(h.x, h.y); await page.waitForTimeout(300);
    const b = await page.evaluate((col) => { const r = document.querySelector(`[role=columnheader][data-ssg-col-key=${col}] .ssg-icon-btn`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, col);
    await page.mouse.click(b.x, b.y); await page.waitForTimeout(400);
    return page.evaluate(() => [...document.querySelectorAll('[role^=menuitem]')].map((m) => m.textContent.trim()));
  };
  const items = await openMenu('effort');
  out.push(`effort menu: ${JSON.stringify(items)}`);
  await page.evaluate(() => [...document.querySelectorAll('[role^=menuitem]')].find((m) => /^Filter/.test(m.textContent.trim()))?.setAttribute('data-pick', 'f'));
  await page.click('[data-pick=f]');
  await page.waitForTimeout(1200);
  const pop = await page.evaluate(() => {
    const p = document.querySelector('.ssg-filter-popover');
    if (!p) return null;
    const labels = [...p.querySelectorAll('label, [role=option], [role=checkbox]')].map((x) => x.textContent.trim()).filter(Boolean);
    return { text: p.textContent.slice(0, 400), labels: labels.slice(0, 30), count: labels.length };
  });
  out.push(`effort filter popover: ${JSON.stringify(pop)}`);
  await page.screenshot({ path: 'shots/t7-effort-filter.png' });
  // does the candidate list contain parent aggregate values (e.g. 918)?
  const leafEfforts = new Set(tasks.filter((t) => !idx.children.has(t.id)).map((t) => String(t.effort)));
  out.push(`  leaf distinct effort values: ${leafEfforts.size}; has "918" in popover? ${pop?.text.includes('918')}`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // Apply numberSet condition effort >= 5 via applyState
  await page.evaluate(() => window.__wbsGrid.applyState({ filters: { columnFilters: { effort: { kind: 'numberSet', condition: { mode: 'comparison', operator: '>=', value: 5 }, set: null } } } }));
  await page.waitForTimeout(800);
  const mf = (t) => !idx.children.has(t.id) && typeof t.effort === 'number' && t.effort >= 5;
  // what does a parent do: own effort is null, so parents never match by themselves
  let exp = L.expectedView(tasks, new Set(), { filter: mf, filterOpen: () => true });
  let dom = await L.readDom(page);
  let p = L.compareView(dom, exp, { matchedFn: mf });
  out.push(`effort >= 5: expected=${exp.rows.length} matched=${tasks.filter(mf).length} problems=${p.length} ${p.slice(0, 5).join(' / ')}`);
  out.push(`  bar: ${await page.evaluate(() => document.querySelector('.ssg-bar-chip')?.textContent)}`);
  // Parent agg should be sum of matched leaves only
  await page.screenshot({ path: 'shots/t7-effort-gte5.png' });

  // Now effort >= 100: only parents' aggregates are that large. Leaves max 6.
  await page.evaluate(() => window.__wbsGrid.applyState({ filters: { columnFilters: { effort: { kind: 'numberSet', condition: { mode: 'comparison', operator: '>=', value: 100 }, set: null } } } }));
  await page.waitForTimeout(800);
  dom = await L.readDom(page);
  out.push(`effort >= 100 (only parent aggregates are that big): rendered rows=${dom.length} bar=${await page.evaluate(() => document.querySelector('.ssg-bar-chip')?.textContent)}`);

  // Date filter on Start (dateSet) range: start in 2026-04-01..2026-04-05
  await page.evaluate(() => window.__wbsGrid.applyState({ filters: { columnFilters: {} } }));
  await page.waitForTimeout(500);
  // Global filter on an aggregate display text "918"
  const fb = page.locator('input[placeholder="Filter all columns"]');
  await fb.fill('918');
  await page.waitForTimeout(800);
  dom = await L.readDom(page);
  out.push(`global filter "918" (phase 1 aggregated effort): rows=${dom.map((d) => d.key + (d.unmatched ? '(u)' : '')).slice(0, 8).join(',')} bar=${await page.evaluate(() => document.querySelector('.ssg-bar-chip')?.textContent)}`);
  await fb.fill('Avg');
  await page.waitForTimeout(800);
  dom = await L.readDom(page);
  out.push(`global filter "Avg": rows=${dom.length} bar=${await page.evaluate(() => document.querySelector('.ssg-bar-chip')?.textContent)}`);
  await fb.fill('');
  await page.waitForTimeout(800);

  // Set filter on Owner: choose one owner -> parents whose own owner doesn't match but have matching descendants -> unmatched style
  await page.evaluate(() => window.__wbsGrid.applyState({ filters: { columnFilters: { assignee: { kind: 'set', values: ['Emily Chen'] } } } }));
  await page.waitForTimeout(800);
  const mf2 = (t) => t.assignee === 'Emily Chen';
  exp = L.expectedView(tasks, new Set(), { filter: mf2, filterOpen: () => true });
  dom = await L.readDom(page);
  p = L.compareView(dom, exp, { matchedFn: (t) => mf2(t) });
  out.push(`owner = Emily Chen: expected=${exp.rows.length} matched=${tasks.filter(mf2).length} problems=${p.length} ${p.slice(0, 5).join(' / ')}`);
  await page.screenshot({ path: 'shots/t7-owner.png' });
  // Collapse all during filter then expand all
  await page.click('[data-testid=collapse-all]');
  await page.waitForTimeout(500);
  dom = await L.readDom(page);
  out.push(`  collapse all during filter: rows=${dom.length}`);
  await page.click('[data-testid=expand-all]');
  await page.waitForTimeout(500);
  dom = await L.readDom(page);
  out.push(`  expand all during filter: rows=${dom.length} (expected first ${Math.min(40, exp.rows.length)})`);
  await page.evaluate(() => window.__wbsGrid.applyState({ filters: { columnFilters: {} } }));
  await page.waitForTimeout(800);
  const st = await L.gridState(page);
  out.push(`after clearing filters closed=${st.closedTreeRows.length} (pre-filter default 686)`);

  out.push('--- console');
  out.push(...logs);
  console.log(out.join('\n'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
