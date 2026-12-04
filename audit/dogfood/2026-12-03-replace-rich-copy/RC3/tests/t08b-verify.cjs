const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open('http://localhost:5663/');
  await L.setFilterOnly(page, '分類', ['文具']);
  const gf = page.locator('.ssg-bar--top input');
  await gf.click(); await page.keyboard.type('ベトナム');
  await page.waitForTimeout(2500);
  await L.openReplace(page, '田中工業', '田中工業本社', '[role=row] [data-ssg-col-key="name"]');
  console.log('count', await page.locator('.ssg-find-bar-count').textContent());
  console.log(await L.clickReplaceAll(page));
  const res = await page.evaluate(() => {
    const init = window.__rc3.initial; const rows = window.__rc3.rows();
    const isVisible = (r) => r.category === 'stationery' && Object.entries(r).some(([k, v]) => String(v).includes('ベトナム'));
    let expCells = 0, got = 0, wrong = 0, wrongSamples = [];
    for (let i = 0; i < rows.length; i++) {
      const a = init[i], b = rows[i];
      for (const k of ['maker', 'description', 'name']) {
        const shouldChange = isVisible(a) && a[k].includes('田中工業');
        if (shouldChange) expCells++;
        if (a[k] !== b[k]) { got++; if (!shouldChange) { wrong++; if (wrongSamples.length < 3) wrongSamples.push([a.id, k, a[k], b[k]]); } }
      }
    }
    return { expCells, got, wrong, wrongSamples };
  });
  console.log(res);
  await browser.close();
})();
