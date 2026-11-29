const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const g = (fn) => page.evaluate((fn) => new Function('grid', fn)(window.__grid), fn);
  await g("grid.setColumnGroupOpen('fy', false)"); await page.waitForTimeout(200);
  await g("grid.setColumnGroupOpen('zzz', false)"); await page.waitForTimeout(200);
  await g("grid.applyState({ closedColumnGroups: ['nope'] })"); await page.waitForTimeout(200);
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n---\n'));
  await browser.close();
})();
