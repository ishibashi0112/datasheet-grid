const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/');
  for (const dir of ['asc', 'desc']) {
    await page.evaluate((d) => window.__grid.applyState({ sort: [{ columnKey: 'tags', direction: d }] }), dir);
    await page.waitForTimeout(500);
    const data = await page.evaluate(() => {
      const d = window.__grid.getExportData({ scope: 'view' });
      return d;
    });
    const idx = data.columns ? data.columns.findIndex((c) => c.key === 'tags') : -1;
    const seq = data.rows.map((r) => (r.cells ? r.cells[idx].text : JSON.stringify(r)));
    const uniq = [];
    for (const s of seq) if (uniq[uniq.length - 1] !== s) uniq.push(s);
    console.log(dir, 'groups in order:', uniq.length, JSON.stringify(uniq.slice(0, 25)));
    console.log(' ... last', JSON.stringify(uniq.slice(-6)));
  }
  console.log(logs.join('\n'));
  await browser.close();
})();
