const { open, sleep, frames } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open(process.argv[2] || 'http://localhost:5643/?rows=40');
  await page.evaluate(() => window.__e3.grid().focusNewRow()); await frames(page, 3); await sleep(200);
  const res = await page.evaluate(() => {
    const el = document.querySelector('.ssg-row-header-cell--new');
    const out = [];
    const walk = (rules, layer) => { for (const r of rules) {
      if (r.cssRules && !r.selectorText) walk(r.cssRules, (layer || '') + (r.name ? '@' + r.name : r.conditionText ? '@media ' + r.conditionText : '@?'));
      else if (r.selectorText) { try { if (el.matches(r.selectorText) && (r.style.color || r.style.fontWeight)) out.push(`${layer || ''} ${r.selectorText} {color:${r.style.color} fw:${r.style.fontWeight}}`); } catch {} }
    } };
    for (const s of document.styleSheets) { try { walk(s.cssRules, ''); } catch {} }
    return out;
  });
  console.log(res.join('\n'));
  await browser.close();
})();
