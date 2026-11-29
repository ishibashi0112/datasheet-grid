const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const g = (fn, ...args) => page.evaluate(([fn, args]) => { const grid = window.__grid; return new Function('grid', 'args', fn)(grid, args); }, [fn, args]);
  const head = (s, n = 4) => s.split('\r\n').slice(0, n).join('\n');
  console.log('--- includeHeaders:false + groups\n' + head(await g("return grid.exportCsv({ includeHeaders: false, includeColumnGroups: true })"), 2));
  // select via clicking the Q2 group header
  const q2 = page.locator('.ssg-col-group-cell[data-ssg-col-group="q2"] .ssg-col-group-title, .ssg-col-group-cell[data-ssg-col-group="q2"]').first();
  const box = await page.locator('.ssg-col-group-cell[data-ssg-col-group="q2"]').boundingBox();
  await page.mouse.click(box.x + box.width - 60, box.y + box.height / 2);
  await page.waitForTimeout(200);
  console.log('selection after Q2 header click', JSON.stringify(await g('return grid.getSelection()')));
  console.log('bottom bar:', await page.locator('.ssg-bottom-bar, [class*="bottom"]').first().textContent());
  console.log('--- selection CSV with groups\n' + head(await g("return grid.exportCsv({ scope: 'selection', includeColumnGroups: true })"), 5));
  console.log('selection data groups', JSON.stringify((await g("return grid.getExportData({ scope: 'selection', includeColumnGroups: true })")).columnGroups));
  // Shift-click H2 group to extend
  const h2 = await page.locator('.ssg-col-group-cell[data-ssg-col-group="fy"]').boundingBox();
  await page.keyboard.down('Shift');
  await page.mouse.click(h2.x + h2.width / 2 + 40, h2.y + h2.height / 2);
  await page.keyboard.up('Shift');
  await page.waitForTimeout(200);
  console.log('selection after shift-click FY', JSON.stringify(await g('return grid.getSelection()')));
  console.log('--- selection CSV with groups (Q2..FY)\n' + head(await g("return grid.exportCsv({ scope: 'selection', includeColumnGroups: true })"), 4));
  await page.screenshot({ path: 'shots/05-selection-q2-fy.png' });
  // copy
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(200);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  console.log('--- clipboard (first 4 lines)\n' + clip.split(/\r?\n/).slice(0, 4).map((l) => l.replace(/\t/g, '⇥')).join('\n'));
  console.log('clipboard lines', clip.split(/\r?\n/).length);
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
