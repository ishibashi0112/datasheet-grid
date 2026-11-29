const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs, shot } = await open();
  const g = (fn) => page.evaluate((fn) => new Function('grid', fn)(window.__grid), fn);
  const clickToggle = async (k) => { const t = page.locator(`.ssg-col-group-cell[data-ssg-col-group="${k}"] .ssg-col-group-toggle`).first(); const b = await t.boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(300); };
  await clickToggle('q2');
  await clickToggle('h2');
  console.log('state closed', JSON.stringify((await g('return grid.getState()')).closedColumnGroups));
  console.log('saved', await page.evaluate(() => JSON.parse(localStorage.getItem('g2-budget-grid-state') || 'null')?.closedColumnGroups));
  await page.evaluate(() => sessionStorage.setItem('__keep', '1'));
  await page.reload(); await page.waitForSelector('.ssg-root'); await page.waitForTimeout(600);
  console.log('after reload closed', JSON.stringify((await g('return grid.getState()')).closedColumnGroups));
  console.log('log after reload:', await page.locator('[data-testid="log"]').textContent());
  await shot('19-after-reload');
  // applyState to open all
  await g('grid.applyState({ closedColumnGroups: [] })'); await page.waitForTimeout(300);
  console.log('after applyState []', JSON.stringify((await g('return grid.getState()')).closedColumnGroups), 'log:', await page.locator('[data-testid="log"]').textContent());
  // applyState with unknown key + non-collapsible key
  await g("grid.applyState({ closedColumnGroups: ['nope', 'fy', 'q3'] })"); await page.waitForTimeout(300);
  console.log('after applyState [nope,fy,q3]', JSON.stringify((await g('return grid.getState()')).closedColumnGroups));
  // setColumnGroupOpen on non-collapsible
  await g("grid.setColumnGroupOpen('fy', false)"); await page.waitForTimeout(200);
  await g("grid.setColumnGroupOpen('zzz', false)"); await page.waitForTimeout(200);
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
