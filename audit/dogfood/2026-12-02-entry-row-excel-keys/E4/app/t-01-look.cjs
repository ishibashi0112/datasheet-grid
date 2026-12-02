const { open, SHOTS } = require('./t-common.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await page.screenshot({ path: SHOTS + '01-initial.png' });
  // 新しい行の DOM
  const info = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('[data-ssg-new-row]')];
    return rows.map((r) => ({ cls: r.className, attr: r.getAttribute('data-ssg-new-row'), aria: r.getAttribute('aria-rowindex'), html: r.outerHTML.slice(0, 600) }));
  });
  console.log(JSON.stringify(info, null, 1));
  const grid = await page.evaluate(() => { const g = document.querySelector('[role=grid]'); return { rc: g.getAttribute('aria-rowcount'), cc: g.getAttribute('aria-colcount'), label: g.getAttribute('aria-label') }; });
  console.log(grid);
  console.log(logs.join('\n'));
  await browser.close();
})();
