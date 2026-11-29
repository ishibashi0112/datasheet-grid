const { open } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open('http://localhost:5602/repro.html?case=quote', { viewport: { width: 700, height: 500 } });
  const g = (fn) => page.evaluate((fn) => new Function('grid', fn)(window.__grid), fn);
  console.log(JSON.stringify((await g("return grid.exportCsv({ includeColumnGroups: true })")).split('\r\n').slice(0, 4)));
  console.log(JSON.stringify((await g("return grid.exportCsv({ includeColumnGroups: true, escapeFormulas: true })")).split('\r\n').slice(0, 4)));
  console.log(JSON.stringify((await g("return grid.exportCsv({ includeColumnGroups: true, delimiter: '\\t' })")).split('\r\n').slice(0, 4)));
  await page.screenshot({ path: 'shots/r05-quote.png', clip: { x: 0, y: 80, width: 700, height: 150 } });
  await browser.close();
})();
