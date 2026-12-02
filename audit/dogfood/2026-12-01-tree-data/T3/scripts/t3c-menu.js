const L = require('./lib');
(async () => {
  const { browser, page, logs } = await L.launch({ dsf: 2 });
  await L.openWbs(page);
  for (const col of ['name', 'assignee', 'effort']) {
    const b = await page.evaluate((col) => {
      const btn = document.querySelector(`[role=columnheader][data-ssg-col-key=${col}] .ssg-icon-btn`);
      const r = btn.getBoundingClientRect();
      const cs = getComputedStyle(btn);
      return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height, vis: cs.visibility, op: cs.opacity, disp: cs.display, pe: cs.pointerEvents };
    }, col);
    await page.mouse.move(b.x - 30, b.y);
    await page.waitForTimeout(200);
    const at = await page.evaluate(({ x, y }) => { const e = document.elementFromPoint(x, y); return e && (e.className + ' ' + (e.getAttribute('aria-label') || '')); }, b);
    await page.mouse.click(b.x, b.y);
    await page.waitForTimeout(500);
    const items = await page.evaluate(() => [...document.querySelectorAll('[role^=menuitem]')].map((m) => m.textContent.trim()));
    console.log(col, JSON.stringify(b), 'elementAtPoint=', at, 'items=', items.length);
    await page.screenshot({ path: `shots/t3c-menu-${col}.png`, clip: { x: 0, y: 130, width: 800, height: 300 } });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
  }
  console.log(logs.join('\n'));
  await browser.close();
})();
