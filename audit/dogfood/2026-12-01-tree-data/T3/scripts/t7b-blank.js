const L = require('./lib');
(async () => {
  await L.resetServer();
  const { browser, page, logs } = await L.launch();
  await L.openWbs(page);
  const h = await page.evaluate(() => { const r = document.querySelector(`[role=columnheader][data-ssg-col-key=effort]`).getBoundingClientRect(); return { x: r.x + 20, y: r.y + r.height / 2 }; });
  await page.mouse.move(h.x, h.y); await page.waitForTimeout(300);
  const b = await page.evaluate(() => { const r = document.querySelector(`[role=columnheader][data-ssg-col-key=effort] .ssg-icon-btn`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await page.mouse.click(b.x, b.y); await page.waitForTimeout(400);
  await page.evaluate(() => [...document.querySelectorAll('[role^=menuitem]')].find((m) => /^Filter/.test(m.textContent.trim())).setAttribute('data-pick', 'f'));
  await page.click('[data-pick=f]'); await page.waitForTimeout(1200);
  const clickLabel = async (t) => { await page.evaluate((t) => { const l = [...document.querySelectorAll('.ssg-filter-popover label')].find((x) => x.textContent.trim() === t); l.setAttribute('data-pick', 'l'); }, t); await page.click('[data-pick=l]'); await page.evaluate(() => document.querySelector('[data-pick=l]')?.removeAttribute('data-pick')); await page.waitForTimeout(200); };
  await clickLabel('(Select all)');
  await clickLabel('(Blank)');
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'shots/t7b-blank-popover.png' });
  // Close popover (apply is live?)
  await page.keyboard.press('Escape'); await page.waitForTimeout(800);
  const st = await L.gridState(page);
  console.log('filter state:', JSON.stringify(st.filters));
  const dom = await L.readDom(page);
  console.log('rows:', dom.length, dom.slice(0, 8).map((d) => `${d.key} L${d.level} exp=${d.expanded} eff="${d.cells.effort}" start="${d.cells.start}" u=${d.unmatched}`).join('\n  '));
  console.log('bar:', await page.evaluate(() => document.querySelector('.ssg-bar-chip')?.textContent));
  await page.screenshot({ path: 'shots/t7b-blank.png' });
  console.log(logs.join('\n'));
  await browser.close();
})();
