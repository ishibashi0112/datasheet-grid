const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs, shot } = await open();
  const g = (fn) => page.evaluate((fn) => new Function('grid', fn)(window.__grid), fn);
  const st = await g('return grid.getState()');
  const cols = st.columns.map((c) => (/^q\d/.test(c.key) ? { ...c, visible: false } : c));
  await g(`grid.applyState({ columns: ${JSON.stringify(cols)} })`); await page.waitForTimeout(500);
  console.log('visible', (await g('return grid.getExportData()')).columns.map((c) => c.key).join(','));
  console.log(JSON.stringify((await g("return grid.exportCsv({ includeColumnGroups: true })")).split('\r\n').slice(0, 4)));
  console.log(JSON.stringify((await g("return grid.getExportData({ includeColumnGroups: true })")).columnGroups));
  await shot('30-only-fy');
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
