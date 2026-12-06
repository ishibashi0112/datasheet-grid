const { open, BASE } = require('./helpers.cjs');
(async () => {
  const { browser, page } = await open({ viewport: { width: 1600, height: 900 } });
  await page.goto(BASE + '/');
  await page.waitForTimeout(1500);
  const rows = [];
  for (const w of [800, 900, 1000, 1100, 1150, 1200, 1300, 1400, 1500]) {
    await page.evaluate((w) => { document.querySelector('.ssg-root').parentElement.style.width = w + 'px'; document.querySelector('.ssg-root').parentElement.parentElement.style.maxWidth = 'none'; }, w);
    const r = [];
    for (const p of [0, 2, 20, 39]) {
      await page.evaluate((p) => window.__grid.setPage(p), p);
      await page.waitForTimeout(120);
      r.push(await page.evaluate(() => { const bar = document.querySelector('nav.ssg-pager').parentElement; return `${document.querySelector('.ssg-pager-range').textContent}:${Math.round(bar.getBoundingClientRect().height)}`; }));
    }
    rows.push(`grid ${w}px  ` + r.join('  '));
  }
  console.log(rows.join('\n'));
  await browser.close();
})();
