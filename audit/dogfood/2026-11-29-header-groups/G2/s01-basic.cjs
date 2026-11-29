const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs, shot } = await open();
  await shot('01-initial');
  const info = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('[role="row"]')].slice(0, 6).map((r) => ({ idx: r.getAttribute('aria-rowindex'), cls: r.className, cells: [...r.querySelectorAll('[role="columnheader"]')].map((c) => `${c.textContent.trim()}|cs=${c.getAttribute('aria-colspan')}|ci=${c.getAttribute('aria-colindex')}`) }));
    return rows;
  });
  console.log(JSON.stringify(info, null, 1));
  console.log(logs.join('\n'));
  await browser.close();
})();
