const { open, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await shot(page, '01-first');
  const info = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('[role="row"]')].slice(0, 12).map((r) => ({
      idx: r.getAttribute('aria-rowindex'),
      cls: r.className.slice(0, 60),
      cells: [...r.querySelectorAll('[role="columnheader"],[role="gridcell"],[role="rowheader"]')].slice(0, 6).map((c) => `${c.getAttribute('role')}:${c.getAttribute('aria-colindex')}/${c.getAttribute('aria-colspan') || ''}:${(c.textContent || '').trim().slice(0, 12)}`),
    }));
    const grid = document.querySelector('[role="grid"]');
    return { rowcount: grid?.getAttribute('aria-rowcount'), colcount: grid?.getAttribute('aria-colcount'), rows };
  });
  console.log(JSON.stringify(info, null, 1));
  console.log(logs.join('\n'));
  await browser.close();
})();
