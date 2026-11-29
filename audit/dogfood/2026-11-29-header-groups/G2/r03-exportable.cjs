const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('http://localhost:5602/repro.html?case=exportable', { viewport: { width: 900, height: 600 } });
  const g = (fn) => page.evaluate((fn) => new Function('grid', fn)(window.__grid), fn);
  console.log('CSV:\n' + (await g("return grid.exportCsv({ includeColumnGroups: true })")).split('\r\n').slice(0, 4).join('\n'));
  const d = await g("return grid.getExportData({ includeColumnGroups: true })");
  console.log('cols', d.columns.map((c) => c.key).join(','), 'groups', JSON.stringify(d.columnGroups));
  // selection across groups: select b..d range
  await g('grid.selectRange({ start: { row: 0, col: 1 }, end: { row: 2, col: 3 } })');
  console.log('sel CSV:\n' + (await g("return grid.exportCsv({ scope: 'selection', includeColumnGroups: true })")).split('\r\n').join('\n'));
  console.log('sel groups', JSON.stringify((await g("return grid.getExportData({ scope: 'selection', includeColumnGroups: true })")).columnGroups));
  console.log('raw groups', JSON.stringify((await g("return grid.getExportData({ scope: 'raw', includeColumnGroups: true })")).columnGroups));
  // hide b via columns visible false? use applyState
  const st = await g('return grid.getState()');
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
