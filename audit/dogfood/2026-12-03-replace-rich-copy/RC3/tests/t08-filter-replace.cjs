// 列フィルター中・全体フィルター中のすべて置換
const L = require('./lib.cjs');
const url = process.argv[2] ?? 'http://localhost:5663/';
(async () => {
  const { browser, page, logs } = await L.open(url);
  await L.setFilterOnly(page, '分類', ['文具']);
  const visible = await page.evaluate(() => document.querySelector('.ssg-bar--top')?.textContent);
  console.log('top bar', visible);
  await L.openReplace(page, '(株)', '株式会社', '[role=row] [data-ssg-col-key="name"]');
  console.log('count', await page.locator('.ssg-find-bar-count').textContent());
  const r = await L.clickReplaceAll(page);
  console.log('replaceAll', r);
  const d = await L.diffRows(page);
  const cats = {}; for (const c of d.cells) cats[c.cat] = (cats[c.cat] ?? 0) + 1;
  const expected = await page.evaluate(() => window.__rc3.initial.filter((r) => r.category === 'stationery' && r.maker.includes('(株)')).length);
  console.log('changed cells', d.n, 'by category', cats, 'expected', expected, 'keys', [...new Set(d.cells.map((c) => c.k))]);
  await L.shot(page, '08-filter-replace');
  // フィルターを外して他の分類が変わっていないこと
  await page.keyboard.press('Escape');
  // 全体フィルター
  const gf = page.locator('.ssg-bar--top input');
  await gf.click(); await page.keyboard.type('ベトナム');
  await page.waitForTimeout(2500);
  console.log('top bar', await page.evaluate(() => document.querySelector('.ssg-bar--top')?.textContent));
  await L.openReplace(page, '田中工業', '田中工業本社', '[role=row] [data-ssg-col-key="name"]');
  console.log('count', await page.locator('.ssg-find-bar-count').textContent());
  const r2 = await L.clickReplaceAll(page);
  console.log('replaceAll2', r2);
  const d2 = await L.diffRows(page);
  const t = d2.cells.filter((c) => c.k === 'maker' && String(c.to).includes('田中工業本社'));
  const origins = {}; for (const c of t) origins[c.row.origin] = (origins[c.row.origin] ?? 0) + 1;
  const exp2 = await page.evaluate(() => window.__rc3.initial.filter((r) => r.maker.includes('田中工業') && (Object.values(r).some((v) => String(v).includes('ベトナム')))).length);
  console.log('田中工業本社 by origin', origins, 'expected', exp2);
  // description にも 田中工業 が入っている(「田中工業の…」)
  const descHits = d2.cells.filter((c) => c.k === 'description' && String(c.to).includes('田中工業本社')).length;
  console.log('description replaced', descHits);
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
