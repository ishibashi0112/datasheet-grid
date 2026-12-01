// Sorting, filtering, find, export, reveal.
const L = require('./lib');

const JP = /[　-〿぀-ヿ一-鿿＀-￯]/;

(async () => {
  await L.resetServer();
  const { browser, page, logs } = await L.launch();
  const out = [];
  const tasks = await L.serverTasks();
  const idx = L.indexTree(tasks);
  await L.openWbs(page);
  const st = await L.gridState(page);
  let closed = new Set(st.closedTreeRows);
  // Open a few for richer checks
  await page.evaluate(() => { for (const k of ['T-0002', 'T-0003', 'T-0025']) window.__wbsGrid.setTreeRowOpen(k, true); });
  await page.waitForTimeout(300);
  for (const k of ['T-0002', 'T-0003', 'T-0025']) closed.delete(k);

  const effOf = (t) => (idx.children.has(t.id) ? L.expectedAgg(idx, t.id).effort : t.effort);
  const check = async (label, opts) => {
    const exp = L.expectedView(tasks, closed, opts);
    const dom = await L.readDom(page);
    const p = L.compareView(dom, exp, opts);
    out.push(`${label}: rendered=${dom.length} expected=${exp.rows.length} problems=${p.length}${p.length ? '\n   ' + p.slice(0, 8).join('\n   ') : ''}`);
    return { exp, dom };
  };

  // --- Sort by Effort desc via column menu
  const openMenu = async (col) => {
    const h = await page.evaluate((col) => {
      const r = document.querySelector(`[role=columnheader][data-ssg-col-key=${col}]`).getBoundingClientRect();
      return { x: r.x + 20, y: r.y + r.height / 2 };
    }, col);
    await page.mouse.move(h.x, h.y);
    await page.waitForTimeout(400);
    const b = await page.evaluate((col) => {
      const btn = document.querySelector(`[role=columnheader][data-ssg-col-key=${col}] .ssg-icon-btn`);
      const r = btn.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    }, col);
    await page.mouse.click(b.x, b.y);
    await page.waitForTimeout(400);
    return page.evaluate(() => [...document.querySelectorAll('[role=menu] [role^=menuitem], .ssg-menu-panel [role^=menuitem]')].map((m) => m.textContent.trim()));
  };
  const items = await openMenu('effort');
  out.push(`column menu items: ${JSON.stringify(items)}`);
  const jpItems = items.filter((t) => JP.test(t));
  out.push(`  japanese in menu: ${JSON.stringify(jpItems)}`);
  await page.screenshot({ path: 'shots/t3-colmenu.png' });
  const clickMenu = async (re) => {
    const ok = await page.evaluate((src) => {
      const re = new RegExp(src, 'i');
      const it = [...document.querySelectorAll('[role^=menuitem]')].find((m) => re.test(m.textContent));
      if (!it) return false;
      it.setAttribute('data-pick', '1');
      return true;
    }, re.source);
    if (!ok) return false;
    await page.click('[data-pick="1"]');
    await page.waitForTimeout(500);
    return true;
  };
  out.push(`  clicked desc: ${await clickMenu(/desc/)}`);
  const cmpEffDesc = (a, b) => {
    const x = effOf(a), y = effOf(b);
    if (x == null && y == null) return 0;
    if (x == null) return 1;
    if (y == null) return -1;
    return y - x;
  };
  await check('sort effort desc', { compare: cmpEffDesc });
  out.push(`  sort state: ${JSON.stringify((await L.gridState(page)).sort)}`);
  await L.scrollTo(page, 3000);
  await check('sort effort desc (scrolled)', { compare: cmpEffDesc });
  await L.scrollTo(page, 0);
  await page.screenshot({ path: 'shots/t3-sorted.png' });

  // Sort by name asc
  out.push(`task menu: ${JSON.stringify(await openMenu('name'))}`);
  out.push(`  clicked asc: ${await clickMenu(/asc/)} sort=${JSON.stringify((await L.gridState(page)).sort)}`);
  const cmpName = (a, b) => a.name.localeCompare(b.name, 'en');
  const r = await check('sort name asc (localeCompare en)', { compare: cmpName, checkAgg: false });
  // clear sort
  await page.evaluate(() => window.__wbsGrid.applyState({ sort: [] }));
  await page.waitForTimeout(300);
  await check('sort cleared');

  // --- Global filter "Billing"
  const filterBox = page.locator('.ssg-global-filter input, input[placeholder="Filter all columns"]').first();
  await filterBox.click();
  await page.keyboard.type('Billing', { delay: 40 });
  await page.waitForTimeout(800);
  const matchesQ = (q) => (t) => [t.name, t.assignee, t.code, t.start, t.end].some((v) => String(v).toLowerCase().includes(q));
  const mf = matchesQ('billing');
  await check('global filter "Billing"', { filter: mf, filterOpen: () => true, matchedFn: mf });
  const bar = await page.evaluate(() => [...document.querySelectorAll('.ssg-bar-chip, .ssg-footer-bar span, .ssg-bar span')].map((s) => s.textContent).join(' | '));
  out.push(`  bar: ${bar}`);
  out.push(`  expected matched=${tasks.filter(mf).length}`);
  await page.screenshot({ path: 'shots/t3-filter.png' });

  // Parent that matches but children do not
  await filterBox.fill('');
  await filterBox.click();
  await page.keyboard.type('Design Billing', { delay: 30 });
  await page.waitForTimeout(800);
  const mf2 = matchesQ('design billing');
  const r2 = await check('global filter "Design Billing"', { filter: mf2, filterOpen: () => true, matchedFn: mf2, checkAgg: false });
  const t2 = r2.dom.find((d) => d.key === 'T-0002');
  out.push(`  T-0002 (matched parent with no matching children): ${JSON.stringify(t2 && { cells: t2.cells, expanded: t2.expanded, toggle: t2.toggle })}`);
  const ro = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-row-key="T-0002"] [data-ssg-col-key]')].map((c) => `${c.getAttribute('data-ssg-col-key')}:${c.getAttribute('aria-readonly') ?? '-'}`).join(' '));
  out.push(`  T-0002 readonly flags: ${ro}`);
  // try to edit its effort
  await L.clickCell(page, 'T-0002', 'effort');
  await page.keyboard.type('99');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  const t2b = (await L.readDom(page)).find((d) => d.key === 'T-0002');
  out.push(`  after typing 99 into T-0002 effort while filtered: effort cell="${t2b?.cells.effort}"`);
  const ch = await page.evaluate(() => window.__wbsGrid.getChanges().rows.map((r) => `${r.rowKey}:${r.columnKeys}:${JSON.stringify(r.row.effort)}`));
  out.push(`  getChanges: ${JSON.stringify(ch)}`);
  await page.screenshot({ path: 'shots/t3-filter-parent-only.png' });

  // Filter "peer review", close a parent, then clear filter -> pre-filter open state
  await filterBox.fill('');
  await filterBox.click();
  await page.keyboard.type('peer review', { delay: 30 });
  await page.waitForTimeout(800);
  const mf3 = matchesQ('peer review');
  const r3 = await check('global filter "peer review"', { filter: mf3, filterOpen: () => true, matchedFn: mf3 });
  // close the first phase while filtered
  await page.evaluate(() => window.__wbsGrid.setTreeRowOpen('T-0001', false));
  await page.waitForTimeout(300);
  const stF = await L.gridState(page);
  out.push(`  closedTreeRows during filter (should be pre-filter): size=${stF.closedTreeRows.length}, has T-0001=${stF.closedTreeRows.includes('T-0001')}`);
  await filterBox.fill('');
  await page.waitForTimeout(800);
  await check('filter cleared -> pre-filter open state');
  // Undo the edit made during filter to keep data clean
  await page.evaluate(() => window.__wbsGrid.revertChanges());
  await page.waitForTimeout(300);
  await check('after revertChanges');

  // --- Find Ctrl+F into closed rows
  await page.evaluate(() => window.__wbsGrid.collapseAllTreeRows());
  await page.waitForTimeout(300);
  for (const t of tasks) if (idx.children.has(t.id)) closed.add(t.id);
  await L.clickCell(page, 'T-0001', 'code');
  await page.keyboard.press('Control+f');
  await page.waitForTimeout(300);
  const findOpen = await page.evaluate(() => !!document.querySelector('.ssg-find-bar'));
  await page.keyboard.type('walkthrough', { delay: 30 });
  await page.waitForTimeout(800);
  const findText = await page.evaluate(() => document.querySelector('.ssg-find-bar')?.textContent);
  out.push(`find bar open=${findOpen} text="${findText}"`);
  const findAria = await page.evaluate(() => [...document.querySelectorAll('.ssg-find-bar [aria-label], .ssg-find-bar [title], .ssg-find-bar input')].map((e) => e.getAttribute('aria-label') || e.getAttribute('title') || e.getAttribute('placeholder')));
  out.push(`  find bar labels: ${JSON.stringify(findAria)}`);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(600);
  const a1 = await L.activeInfo(page);
  out.push(`  after Enter: active=${JSON.stringify(a1)} log=${await page.textContent('[data-testid=event-log]')}`);
  const walk = tasks.filter((t) => t.name.includes('walkthrough'));
  out.push(`  first walkthrough task by order: ${walk[0]?.id}; matches=${walk.length}`);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(600);
  out.push(`  after Enter 2: active=${JSON.stringify(await L.activeInfo(page))}`);
  await page.screenshot({ path: 'shots/t3-find.png' });
  await page.keyboard.press('Escape');
  const st3 = await L.gridState(page);
  closed = new Set(st3.closedTreeRows);
  await check('after find (state from getState)');

  // --- Export
  const csv = await page.evaluate(() => window.__wbsGrid.exportCsv({ treeIndent: '  ' }));
  const lines = csv.split('\r\n');
  out.push(`CSV lines=${lines.length} (expect 3000 + header + maybe empty)`);
  out.push('  ' + lines.slice(0, 7).join('\n  '));
  // Check order & indentation against full expected view
  const full = L.expectedView(tasks, new Set());
  let bad = 0;
  for (let i = 0; i < full.rows.length; i++) {
    const cols = lines[i + 1].split(',');
    const nameCell = cols[0].replace(/^"|"$/g, '');
    const want = '  '.repeat(full.rows[i].level) + full.rows[i].task.name;
    if (nameCell !== want) { if (bad < 3) out.push(`  csv mismatch line ${i + 1}: "${nameCell}" vs "${want}"`); bad++; }
  }
  out.push(`  csv name/indent mismatches: ${bad}`);
  const ed = await page.evaluate(() => { const d = window.__wbsGrid.getExportData(); return { rows: d.rows.length, levels: d.treeLevels?.slice(0, 8), header: d.headers ?? d.columns?.map((c) => c.title ?? c.key) }; });
  out.push(`getExportData: ${JSON.stringify(ed)}`);
  const csvDef = await page.evaluate(() => window.__wbsGrid.exportCsv().split('\r\n').slice(0, 4));
  out.push(`CSV default (no indent): ${JSON.stringify(csvDef)}`);
  const csvTrue = await page.evaluate(() => window.__wbsGrid.exportCsv({ treeIndent: true }).split('\r\n').slice(0, 4));
  out.push(`CSV treeIndent:true: ${JSON.stringify(csvTrue)}`);

  // --- Reveal a deep row
  await page.evaluate(() => window.__wbsGrid.collapseAllTreeRows());
  await page.waitForTimeout(300);
  const deep = tasks.filter((t) => t.code.split('.').length === 4).at(-5);
  await page.fill('[data-testid=goto]', deep.id);
  await page.click('[data-testid=goto-btn]');
  await page.waitForTimeout(900);
  const a2 = await L.activeInfo(page);
  const vis = await page.evaluate((k) => {
    const r = document.querySelector(`.ssg-body-row[data-row-key="${k}"]`);
    const sc = document.querySelector('.ssg-scroll-container').getBoundingClientRect();
    if (!r) return 'not rendered';
    const b = r.getBoundingClientRect();
    return { top: b.top, bottom: b.bottom, scTop: sc.top, scBottom: sc.bottom };
  }, deep.id);
  out.push(`reveal ${deep.id} (${deep.code}): active=${JSON.stringify(a2)} visible=${JSON.stringify(vis)} log=${await page.textContent('[data-testid=event-log]')}`);
  const st4 = await L.gridState(page);
  closed = new Set(st4.closedTreeRows);
  await check('after reveal');
  await page.screenshot({ path: 'shots/t3-reveal.png' });

  out.push('--- console');
  out.push(...logs);
  console.log(out.join('\n'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
