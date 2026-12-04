const { launch } = require('./helpers.cjs');
(async () => {
  const { browser, page, logs } = await launch();
  const r = await page.evaluate(() => {
    const set = new Set();
    for (const el of document.querySelectorAll('.ssg-root *')) for (const c of el.classList) if (!c.startsWith('ssg-body-cell') && !c.startsWith('ssg-chip')) set.add(c);
    return [...set].sort();
  });
  console.log(r.join(' '));
  const t = await page.evaluate(() => { const el = document.querySelector('[class*=total]'); return el && el.outerHTML.slice(0, 300); });
  console.log(t);
  console.log(logs.join('\n'));
  await browser.close();
})();
