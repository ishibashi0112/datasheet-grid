// Scan for Japanese UI strings (not data) in English mode across many UI states.
const L = require('./lib');
const JP = /[　-〿぀-ヿ一-鿿＀-￯]/;

(async () => {
  await L.resetServer();
  const tasks = await L.serverTasks();
  const dataStrings = [...new Set(tasks.flatMap((t) => [t.name, t.assignee]))].sort((a, b) => b.length - a.length);
  const strip = (s) => { let x = s; for (const d of dataStrings) if (x.includes(d)) x = x.split(d).join('«data»'); return x; };
  const { browser, page, logs } = await L.launch();
  const found = new Map();
  const scan = async (label) => {
    const items = await page.evaluate(() => {
      const res = [];
      const roots = [...document.querySelectorAll('.ssg-root, .ssg-popover, .ssg-menu-panel, .ssg-filter-popover, .ssg-tooltip, .ssg-select-editor-popover, [role=dialog], [role=menu]')];
      for (const root of roots) {
        for (const el of [root, ...root.querySelectorAll('*')]) {
          for (const a of ['aria-label', 'title', 'placeholder', 'data-ssg-tooltip', 'aria-description', 'aria-roledescription', 'aria-valuetext', 'alt']) {
            const v = el.getAttribute(a);
            if (v) res.push({ where: `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]}[${a}]`, v });
          }
          if (el.closest('.ssg-body-cell') && !el.closest('.ssg-total-cell')) continue; // data cells
          for (const n of el.childNodes) if (n.nodeType === 3 && n.textContent.trim()) res.push({ where: `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]}#text`, v: n.textContent.trim() });
        }
      }
      return res;
    });
    let n = 0;
    for (const it of items) {
      const s = strip(it.v);
      if (JP.test(s)) {
        const key = `${it.where} :: ${it.v}`;
        if (!found.has(key)) { found.set(key, label); n++; }
      }
    }
    return { total: items.length, jp: n };
  };
  const res = [];
  await L.openWbs(page);
  res.push(['base', await scan('base')]);
  // hover toggle for tooltip
  const tb = await page.evaluate(() => { const b = document.querySelector('.ssg-tree-toggle').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
  await page.mouse.move(tb.x, tb.y); await page.waitForTimeout(900);
  res.push(['toggle tooltip', await scan('toggle tooltip')]);
  // header menu
  const openMenu = async (col) => {
    const h = await page.evaluate((col) => { const r = document.querySelector(`[role=columnheader][data-ssg-col-key=${col}]`).getBoundingClientRect(); return { x: r.x + 20, y: r.y + r.height / 2 }; }, col);
    await page.mouse.move(h.x, h.y); await page.waitForTimeout(300);
    const b = await page.evaluate((col) => { const r = document.querySelector(`[role=columnheader][data-ssg-col-key=${col}] .ssg-icon-btn`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, col);
    await page.mouse.click(b.x, b.y); await page.waitForTimeout(400);
  };
  await openMenu('effort');
  res.push(['col menu', await scan('col menu')]);
  // Pin submenu
  await page.evaluate(() => [...document.querySelectorAll('[role^=menuitem]')].find((m) => /Pin column/.test(m.textContent))?.setAttribute('data-pick', 'pin'));
  await page.hover('[data-pick=pin]'); await page.waitForTimeout(400);
  res.push(['pin submenu', await scan('pin submenu')]);
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // filter popover via "Manage filters…" -> tool panel
  await openMenu('assignee');
  await page.evaluate(() => [...document.querySelectorAll('[role^=menuitem]')].find((m) => /Manage filters/.test(m.textContent))?.setAttribute('data-pick', 'mf'));
  await page.click('[data-pick=mf]'); await page.waitForTimeout(1200);
  res.push(['tool panel filters', await scan('tool panel filters')]);
  await page.screenshot({ path: 'shots/t6-toolpanel.png' });
  // add filter
  const addBtn = await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /Add filter/i.test(x.textContent)); if (b) b.setAttribute('data-pick', 'add'); return !!b; });
  if (addBtn) { await page.click('[data-pick=add]'); await page.waitForTimeout(500); res.push(['add filter menu', await scan('add filter menu')]); await page.screenshot({ path: 'shots/t6-addfilter.png' }); }
  // pick "Owner"
  const pickOwner = await page.evaluate(() => { const b = [...document.querySelectorAll('[role^=menuitem], [role=option], button')].find((x) => x.textContent.trim().startsWith('Owner')); if (b) b.setAttribute('data-pick', 'owner'); return !!b; });
  if (pickOwner) { await page.click('[data-pick=owner]'); await page.waitForTimeout(1000); res.push(['owner filter popover', await scan('owner filter popover')]); await page.screenshot({ path: 'shots/t6-filterpop.png' }); }
  // check one value and apply
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // Choose columns tab
  await openMenu('effort');
  await page.evaluate(() => [...document.querySelectorAll('[role^=menuitem]')].find((m) => /Choose columns/.test(m.textContent))?.setAttribute('data-pick', 'cc'));
  await page.click('[data-pick=cc]'); await page.waitForTimeout(1000);
  res.push(['tool panel columns', await scan('tool panel columns')]);
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  // date filter popover through column menu filter? use applyState to set a date filter & open filter manager
  // Find bar
  await L.clickCell(page, 'T-0001', 'code');
  await page.keyboard.press('Control+f'); await page.waitForTimeout(300);
  await page.keyboard.type('zzzz'); await page.waitForTimeout(600);
  res.push(['find no match', await scan('find no match')]);
  await page.keyboard.press('Escape');
  // Global filter no match
  const fb = page.locator('input[placeholder="Filter all columns"]');
  await fb.fill('zzzzqq'); await page.waitForTimeout(800);
  res.push(['filter no rows', await scan('filter no rows')]);
  await page.screenshot({ path: 'shots/t6-norows.png' });
  await fb.fill('Billing'); await page.waitForTimeout(800);
  res.push(['filter chip', await scan('filter chip')]);
  await fb.fill(''); await page.waitForTimeout(800);
  // Editing: invalid value tooltip & unsaved tooltip
  await page.evaluate(() => window.__wbsGrid.setTreeRowOpen('T-0002', true));
  await page.evaluate(() => window.__wbsGrid.setTreeRowOpen('T-0003', true));
  await page.waitForTimeout(300);
  await L.clickCell(page, 'T-0004', 'progress');
  await page.keyboard.type('150'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  const b4 = await L.cellBox(page, 'T-0004', 'progress');
  await page.mouse.move(b4.x + b4.w / 2, b4.y + b4.h / 2); await page.waitForTimeout(900);
  res.push(['invalid tooltip', await scan('invalid tooltip')]);
  const tipText = await page.evaluate(() => [...document.querySelectorAll('.ssg-tooltip')].filter((t) => getComputedStyle(t).opacity !== '0').map((t) => t.textContent));
  // name required validation
  await L.clickCell(page, 'T-0005', 'name');
  await page.keyboard.press('F2'); await page.keyboard.press('Control+a'); await page.keyboard.press('Delete'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  res.push(['name validation', await scan('name validation')]);
  // date editor
  await L.clickCell(page, 'T-0005', 'start');
  await page.keyboard.type('notadate'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  res.push(['date invalid', await scan('date invalid')]);
  await page.keyboard.press('Escape');
  // select editor
  await L.clickCell(page, 'T-0005', 'assignee'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  res.push(['select editor', await scan('select editor')]);
  await page.keyboard.press('Escape');
  // Context menu with revert items
  const nb = await L.cellBox(page, 'T-0004', 'progress');
  await page.mouse.click(nb.x + nb.w / 2, nb.y + nb.h / 2, { button: 'right' }); await page.waitForTimeout(400);
  res.push(['context menu', await scan('context menu')]);
  const ctxItems = await page.evaluate(() => [...document.querySelectorAll('[role^=menuitem]')].map((m) => m.textContent.trim()));
  await page.keyboard.press('Escape');
  // range selection footer
  await L.clickCell(page, 'T-0004', 'effort'); await page.keyboard.press('Shift+ArrowDown'); await page.keyboard.press('Shift+ArrowDown');
  res.push(['range footer', await scan('range footer')]);
  const footer = await page.evaluate(() => document.querySelector('.ssg-root')?.querySelectorAll('[class*=bar]')?.length);
  await page.screenshot({ path: 'shots/t6-range.png' });
  // column header hover tooltip & resize
  // Collapsed toggle label (aria) for a row with empty name
  await L.clickCell(page, 'T-0003', 'name');
  await page.keyboard.press('F2'); await page.keyboard.press('Control+a'); await page.keyboard.press('Delete'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  const emptyLabel = await page.evaluate(() => document.querySelector('.ssg-body-row[data-row-key="T-0003"] .ssg-tree-toggle')?.getAttribute('aria-label'));

  console.log('scan results:', res.map(([l, r]) => `${l}: ${r.total} strings, new JP=${r.jp}`).join('\n  '));
  console.log('Japanese UI strings found:');
  for (const [k, v] of found) console.log(`  [${v}] ${k}`);
  console.log('invalid tooltip text:', JSON.stringify(tipText));
  console.log('context menu items:', JSON.stringify(ctxItems));
  console.log('toggle label of row with empty name:', emptyLabel);
  console.log('--- console');
  console.log(logs.join('\n'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
