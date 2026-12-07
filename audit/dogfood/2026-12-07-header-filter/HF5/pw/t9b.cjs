const { open, counts, filters, filterInput } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '');
  await page.evaluate(() => { window.__t0 = performance.now(); window.__seq = []; const g = window.__grid; const orig = g.applyState; });
  await page.evaluate(() => { const push = window.__filtersLog.push.bind(window.__filtersLog); window.__filtersLog.push = (f) => { window.__seq.push([Math.round(performance.now() - window.__t0), JSON.stringify(f.columnFilters)]); return push(f); }; });
  await (await filterInput(page, 'staff')).click();
  await page.keyboard.type('鈴木');
  await page.evaluate(() => { window.__seq.push([Math.round(performance.now() - window.__t0), 'applyState 田中']); window.__grid.applyState({ filters: { columnFilters: { staff: { kind: 'text', value: '田中' } } } }); window.__seq.push([Math.round(performance.now() - window.__t0), 'after applyState getState=' + JSON.stringify(window.__grid.getState().filters.columnFilters)]); });
  await page.waitForTimeout(700);
  console.log((await page.evaluate(() => window.__seq)).map((s) => s.join(' ')).join('\n'));
  console.log('final', JSON.stringify((await filters(page)).columnFilters), (await counts(page)).shown);
  await browser.close();
})();
