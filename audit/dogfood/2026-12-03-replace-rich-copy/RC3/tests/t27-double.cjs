// replaceAll を続けて 2 回呼ぶ / ボタンを 2 回押す / openFind せずに呼ぶ
const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open('http://localhost:5663/');
  const res = await page.evaluate(async () => {
    const h = window.__rc3.handle();
    h.openFind({ query: '田中工業', replace: true });
    const p1 = h.replaceAll('田中工業本社');
    const p2 = h.replaceAll('田中工業本社');
    const [a, b] = await Promise.all([p1, p2]);
    await new Promise((r) => setTimeout(r, 500));
    const rows = window.__rc3.rows();
    return { a, b, once: rows.filter((r) => r.maker === '田中工業本社(株)').length, twice: rows.filter((r) => r.maker.includes('本社本社')).length, orig: window.__rc3.initial.filter((r) => r.maker.includes('田中工業')).length, log: window.__rc3.rowsChangeLog.length };
  });
  console.log('two replaceAll calls:', JSON.stringify(res));
  // アプリのボタンをダブルクリック
  await page.goto('http://localhost:5663/'); await page.waitForSelector('.ssg-root'); await page.waitForTimeout(500);
  await page.locator('[data-testid=fix-makers]').dblclick();
  await page.waitForTimeout(3000);
  const r2 = await page.evaluate(() => ({ msg: document.querySelector('[data-testid=message]')?.textContent, left: window.__rc3.rows().filter((r) => r.maker.includes('(株)')).length, kk: window.__rc3.rows().filter((r) => r.maker.includes('株式会社株式会社')).length }));
  console.log('dblclick app button:', JSON.stringify(r2));
  // 検索バーを開かずに replaceAll / replaceNext
  await page.goto('http://localhost:5663/'); await page.waitForSelector('.ssg-root'); await page.waitForTimeout(500);
  const r3 = await page.evaluate(async () => { const h = window.__rc3.handle(); const a = await h.replaceAll('X'); const b = h.replaceNext('X'); return { a, b, open: !!document.querySelector('.ssg-find-bar') }; });
  console.log('without openFind:', JSON.stringify(r3));
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
