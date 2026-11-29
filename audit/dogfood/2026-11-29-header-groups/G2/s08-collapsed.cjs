const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs, shot } = await open();
  const g = (fn) => page.evaluate((fn) => new Function('grid', fn)(window.__grid), fn);
  await g("grid.setColumnGroupOpen('h1', false)");
  await page.waitForTimeout(400);
  const info = await page.evaluate(() => [...document.querySelectorAll('.ssg-col-group-cell')].map((el) => {
    const r = el.getBoundingClientRect();
    const t = el.querySelector('.ssg-col-group-toggle');
    const tr = t?.getBoundingClientRect();
    return `${el.dataset.ssgColGroup} cls=${el.className} rect=${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)} toggle=${t ? `${Math.round(tr.x)},${Math.round(tr.y)} ${Math.round(tr.width)}x${Math.round(tr.height)} label=${t.getAttribute('aria-label')} vis=${getComputedStyle(t).visibility}` : 'none'} sw=${el.scrollWidth} cw=${el.clientWidth}`;
  }));
  console.log(info.join('\n'));
  await page.screenshot({ path: 'shots/08-h1-collapsed-header.png', clip: { x: 320, y: 125, width: 720, height: 110 } });
  console.log('state', JSON.stringify((await g('return grid.getState()')).closedColumnGroups));
  // try toggling q1 while h1 is closed
  await g("grid.setColumnGroupOpen('q1', false)");
  await page.waitForTimeout(300);
  console.log('state after q1 close (h1 closed)', JSON.stringify((await g('return grid.getState()')).closedColumnGroups));
  await g("grid.setColumnGroupOpen('h1', true)");
  await page.waitForTimeout(300);
  console.log('state after h1 open', JSON.stringify((await g('return grid.getState()')).closedColumnGroups));
  await page.screenshot({ path: 'shots/08-h1-reopened-q1-closed.png', clip: { x: 320, y: 125, width: 1100, height: 110 } });
  console.log('log:', await page.locator('[data-testid="log"]').textContent());
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
