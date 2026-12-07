const { open, counts, filters } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '');
  console.log('counts', await counts(page));
  await page.screenshot({ path: '/tmp/dogfood-hf/HF5/shots/smoke.png' });
  const info = await page.evaluate(() => {
    const cells = [...document.querySelectorAll('.ssg-header-filter-cell')].map((c) => ({ key: c.getAttribute('data-ssg-header-filter-key'), html: c.innerHTML.slice(0, 300), rect: c.getBoundingClientRect().toJSON() }));
    const rows = [...document.querySelectorAll('.ssg-header-filter-row')].map((r) => ({ role: r.getAttribute('role'), aria: r.getAttribute('aria-rowindex'), cls: r.className }));
    return { cells, rows };
  });
  console.log(JSON.stringify(info, null, 1).slice(0, 6000));
  console.log(logs.join('\n'));
  await browser.close();
})();
