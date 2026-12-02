const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open('?arrive=0');
  const input = page.getByPlaceholder('グローバルフィルター');
  await input.click();
  await page.keyboard.type('議事録', { delay: 120 });
  await page.waitForTimeout(3000);
  const res = await page.evaluate(() => {
    const g = window.__t2.grid();
    const data = g.getExportData();
    const keys = Object.keys(data);
    const rows = window.__t2.rows();
    const byId = new Map(rows.map((r) => [r.id, r]));
    const exp = window.__expected().out;
    const expIds = new Set(exp.map((e) => e.id));
    // export rows: data.rows? 
    const libRows = (data.rows || []).map((cells, i) => cells);
    return { keys, nrows: data.rows?.length, sample: JSON.stringify(data.rows?.[0]).slice(0, 400), expLen: exp.length, treeLevelsLen: data.treeLevels?.length };
  });
  console.log(JSON.stringify(res, null, 1));
  await browser.close();
})();
