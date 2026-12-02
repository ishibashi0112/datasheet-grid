const { open } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open('http://localhost:5643/?rows=50');
  const html = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.ssg-body-row')];
    return rows.slice(0, 2).map((r) => r.outerHTML.slice(0, 1500)).join('\n----\n') + '\n====\n' + [...document.querySelectorAll('[data-ssg-new-row]')].map((r) => r.outerHTML.slice(0, 2500)).join('\n----\n');
  });
  console.log(html);
  const ga = await page.evaluate(() => { const g = document.querySelector('[role=grid]'); return g && [g.getAttribute('aria-rowcount'), g.getAttribute('aria-colcount')]; });
  console.log(ga);
  await browser.close();
})();
