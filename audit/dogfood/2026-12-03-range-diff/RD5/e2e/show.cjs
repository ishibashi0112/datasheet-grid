// <Show> で表を出し入れ・ハンドルの ref
const fs = require('fs');
const { open, shot } = require('./lib.cjs');
(async () => {
  const mode = process.argv[2] || 'signal';
  const { browser, page, logs } = await open(`http://localhost:5675/?rows=${mode}`);
  await page.evaluate(fs.readFileSync(__dirname + '/mydiff.js', 'utf8'));
  // 1 つ直す
  await page.locator('.ssg-body-row[data-row-key="S-00003"] [data-ssg-col-key="memo"]').click();
  await page.keyboard.type('before-hide'); await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  const h1 = await page.evaluate(() => { window.__oldHandle = window.__app.grid; return window.__mydiff(); });
  console.log('before hide', h1.cells, h1.problems);
  await page.click('[data-test=toggle]');
  await page.waitForTimeout(300);
  const stale = await page.evaluate(() => { const g = window.__oldHandle; const r = { next: g.goToNextChange(), changes: g.getChanges().cellCount, revert: g.revertChanges() }; return r; });
  console.log('stale handle while hidden', stale, 'rows memo', await page.evaluate(() => window.__app.rawRows().find((r) => r.id === 'S-00003').memo));
  await page.click('[data-test=toggle]');
  await page.waitForSelector('.ssg-root');
  await page.waitForTimeout(500);
  const h2 = await page.evaluate(() => ({ same: window.__oldHandle === window.__app.grid, d: window.__mydiff() }));
  console.log('after re-show: handle replaced?', !h2.same, 'cells', h2.d.cells, h2.d.problems, 'bar', h2.d.bar);
  await page.click('[data-test=next]');
  await page.waitForTimeout(300);
  console.log('next on new handle active', await page.evaluate(() => document.querySelector('.ssg-body-cell[id$=active-cell]')?.closest('[data-row-key]')?.getAttribute('data-row-key')));
  console.log('canUndo after re-show', await page.evaluate(() => window.__app.grid.canUndo()));
  // 早く何度も出し入れ(人は動いている)
  for (let i = 0; i < 10; i++) { await page.click('[data-test=toggle]'); await page.waitForTimeout(60); }
  await page.waitForTimeout(800);
  console.log('after fast toggles visible?', await page.evaluate(() => !!document.querySelector('.ssg-root')), await page.evaluate(() => window.__mydiff().problems));
  await shot(page, `show-${mode}`);
  console.log(logs.filter((l) => !l.includes('[vite]') && !/agent repair|what it means|deeper evidence|HUGE_FAN_IN|in <App>|at http/.test(l)).join('\n').slice(0, 3000));
  await browser.close();
})();
