const { open, state, clickCell } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const r = await page.evaluate(() => {
    const d = window.__grid.getExportData({ includeCellSpans: true, rows: { start: 0, count: 45 } });
    return { cols: d.columns.map((c) => c.key ?? c), nrows: d.rows.length, spans: d.cellSpans, keys: Object.keys(d) };
  });
  console.log(JSON.stringify(r).slice(0, 1500));
  const csv = await page.evaluate(() => { let out = ''; const orig = URL.createObjectURL; return typeof window.__grid.exportCsv; });
  console.log('exportCsv', csv);
  await clickCell(page, 5, 'team');
  await page.keyboard.press('Control+c'); await page.waitForTimeout(200);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  console.log('copy team merge lines', clip.split('\n').length, JSON.stringify(clip.slice(0, 30)));
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
