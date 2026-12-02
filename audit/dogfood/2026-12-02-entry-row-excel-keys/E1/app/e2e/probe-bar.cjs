const L = require('./lib.cjs');
(async () => {
  const { browser, page } = await L.open();
  const r = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('.ssg-root [class*="bar"]').forEach((e) => out.push(e.className));
    return [...new Set(out)];
  });
  console.log(r.join('\n'));
  const hdr = await page.evaluate(() => [...document.querySelectorAll('.ssg-header-cell[data-ssg-col-key], [role=columnheader]')].slice(0, 4).map((e) => e.outerHTML.slice(0, 400)));
  console.log(hdr.join('\n'));
  await browser.close();
})();
