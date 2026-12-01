const L = require('./lib');
(async () => {
  await L.resetServer();
  const { browser, page, logs } = await L.launch({ context: { hasTouch: false } });
  await L.openWbs(page);
  await page.evaluate(() => { for (const k of ['T-0002', 'T-0003']) window.__wbsGrid.setTreeRowOpen(k, true); });
  await page.waitForTimeout(300);
  await L.clickCell(page, 'T-0004', 'name');
  await page.keyboard.press('F2'); await page.keyboard.press('Control+a');
  await page.keyboard.type('Draft of the final acceptance review document for billing');
  await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  const openMenu = async (col) => {
    const h = await page.evaluate((col) => { const r = document.querySelector(`[role=columnheader][data-ssg-col-key=${col}]`).getBoundingClientRect(); return { x: r.x + 20, y: r.y + r.height / 2 }; }, col);
    await page.mouse.move(h.x, h.y); await page.waitForTimeout(300);
    const b = await page.evaluate((col) => { const r = document.querySelector(`[role=columnheader][data-ssg-col-key=${col}] .ssg-icon-btn`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, col);
    await page.mouse.click(b.x, b.y); await page.waitForTimeout(400);
  };
  await openMenu('name');
  await page.evaluate(() => [...document.querySelectorAll('[role^=menuitem]')].find((m) => /Autosize this column/.test(m.textContent)).setAttribute('data-pick', 'a'));
  await page.click('[data-pick=a]'); await page.waitForTimeout(600);
  const r = await page.evaluate(() => {
    const c = document.querySelector('.ssg-body-row[data-row-key="T-0004"] .ssg-tree-cell');
    const t = c.lastElementChild;
    return { colW: c.getBoundingClientRect().width, contentRight: t.getBoundingClientRect().right - c.getBoundingClientRect().left, contentScroll: t.scrollWidth, contentW: t.getBoundingClientRect().width };
  });
  console.log('after autosize (menu):', JSON.stringify(r));
  await page.screenshot({ path: 'shots/t9b-autosize.png', clip: { x: 0, y: 140, width: 900, height: 300 } });
  // collapse T-0003 (deep row hidden) and autosize again: should shrink
  await page.evaluate(() => window.__wbsGrid.setTreeRowOpen('T-0003', false));
  await page.waitForTimeout(300);
  await openMenu('name');
  await page.evaluate(() => [...document.querySelectorAll('[role^=menuitem]')].find((m) => /Autosize this column/.test(m.textContent)).setAttribute('data-pick', 'b'));
  await page.click('[data-pick=b]'); await page.waitForTimeout(600);
  console.log('after collapsing T-0003 + autosize:', await page.evaluate(() => document.querySelector('[role=columnheader][data-ssg-col-key=name]').getBoundingClientRect().width));
  // pointer coarse check for toggle size on mobile
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const p2 = await ctx.newPage();
  await p2.goto(L.BASE + '/wbs'); await p2.waitForSelector('.ssg-tree-toggle');
  console.log('mobile coarse?', await p2.evaluate(() => matchMedia('(pointer: coarse)').matches), 'toggle size', await p2.evaluate(() => { const b = document.querySelector('.ssg-tree-toggle').getBoundingClientRect(); return [b.width, b.height]; }), 'row header w', await p2.evaluate(() => document.querySelector('.ssg-row-header-cell').getBoundingClientRect().width), 'checkbox', await p2.evaluate(() => { const b = document.querySelector('.ssg-cell-checkbox .ssg-row-checkbox')?.getBoundingClientRect(); return b && [b.width, b.height]; }));
  await ctx.close();
  console.log(logs.join('\n'));
  await browser.close();
})();
