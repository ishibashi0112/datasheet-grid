const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open('?arrive=0');
  const r = await page.evaluate(() => {
    const g = window.__t2.grid();
    let t = performance.now();
    const csv = g.exportCsv({ treeIndent: true });
    const csvMs = performance.now() - t;
    t = performance.now();
    const data = g.getExportData();
    const dataMs = performance.now() - t;
    const lines = csv.split('\r\n');
    const maxLv = data.treeLevels.reduce((m, x) => (x != null && x > m ? x : m), 0);
    const deepIdx = lines.findIndex((l) => l.includes('深い階層のテスト'));
    return { csvMs: Math.round(csvMs), dataMs: Math.round(dataMs), lines: lines.length, head: lines.slice(0, 5), deep: lines[deepIdx], maxLv };
  });
  console.log(JSON.stringify(r, null, 1));
  await browser.close();
})();
