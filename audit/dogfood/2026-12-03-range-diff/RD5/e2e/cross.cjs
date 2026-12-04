const fs = require('fs');
const { open, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open(`http://localhost:5675/?presence=off&rows=${process.argv[2]||'signal'}`);
  await page.evaluate(fs.readFileSync(__dirname + '/check.js', 'utf8'));
  const r = await page.evaluate(() => {
    const app = window.__app;
    const keys = app.rawRows().map((r) => r.id);
    const ai = keys.indexOf(app.draftInfo.added[3]);
    app.setExtra([{ id: 'cross', rowKeys: keys.slice(ai - 1, ai + 2), columnKeys: ['id', 'date', 'slot'], label: '取り込みで直した', color: '#0891b2' },
      { id: 'cross2', rowKeys: keys.slice(20, 23), columnKeys: ['id', 'date'], label: '固定をまたぐ', color: '#0891b2' }]);
    app.flush();
    return { ai, keys: keys.slice(ai - 1, ai + 2) };
  });
  console.log(r);
  await page.evaluate(() => { document.querySelector('.ssg-scroll-container').scrollTop = 20 * 36 - 100; });
  await page.waitForTimeout(400);
  const info = await page.evaluate(() => [...document.querySelectorAll('[data-ssg-range-decoration^=cross]')].map((el) => { const chain = []; let p = el.parentElement; while (p && chain.length < 5) { chain.push(p.className); p = p.parentElement; } return { id: el.dataset.ssgRangeDecoration, style: el.getAttribute('style'), rect: el.getBoundingClientRect().toJSON(), chain }; }));
  console.log(JSON.stringify(info, null, 1));
  await shot(page, 'cross-pinned');
  const c = await page.evaluate(() => window.__check(window.__app.decorations()));
  console.log(c.issues, JSON.stringify(c.decoResults.filter(d => d.id.startsWith('cross')), null, 1));
  await browser.close();
})();
