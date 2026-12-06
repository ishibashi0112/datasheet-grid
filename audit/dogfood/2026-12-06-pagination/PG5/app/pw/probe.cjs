const { open } = require('./common.cjs');
(async () => {
  const { browser, page, logs } = await open('http://localhost:5685/?delay=300&savefail=0');
  await page.waitForFunction(() => window.__pg5.rows().length > 0);
  await page.waitForTimeout(300);
  const html = await page.evaluate(() => {
    const r = document.querySelectorAll('[role="row"][aria-rowindex="3"]');
    return [...r].map((x) => x.outerHTML.slice(0, 1500)).join('\n----\n');
  });
  console.log(html);
  const grid = await page.evaluate(() => { const g = document.querySelector('[role="grid"],[role="treegrid"]'); return [g.getAttribute('role'), g.getAttribute('aria-rowcount'), g.getAttribute('aria-colcount')] });
  console.log(grid);
  await browser.close();
})();
