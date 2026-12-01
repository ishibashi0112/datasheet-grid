// 本番ビルドで、上司の変更(1 行の applyRows)・行の削除・全体フィルターの 1 文字の時間を、木あり / 平らで比べる
const { chromium } = require('playwright');
const BASE = 'http://127.0.0.1:5636';
async function measure(page, fn) {
  return page.evaluate(async (src) => {
    const f = new Function('return (' + src + ')')();
    const t0 = performance.now();
    f();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    return performance.now() - t0;
  }, fn.toString());
}
(async () => {
  const browser = await chromium.launch();
  for (const mode of ['tree', 'flat', 'tree', 'flat']) {
    const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
    await page.goto(`${BASE}/?initial=off&depth=all${mode === 'flat' ? '&tree=off' : ''}`);
    await page.waitForSelector('.ssg-body-row');
    await page.waitForTimeout(800);
    const res = {};
    const move = [];
    for (let i = 0; i < 5; i++) {
      move.push(await measure(page, () => {
        const rows = window.__rows;
        const L = rows.filter((r) => r.title === '係長');
        const target = L[Math.floor(Math.random() * L.length)];
        const to = rows.filter((r) => r.title === '課長')[Math.floor(Math.random() * 100)];
        window.__grid.applyRows(rows.map((r) => (r.id === target.id ? { ...r, managerId: to.id } : r)));
      }));
      await page.waitForTimeout(150);
    }
    res.move = move.map((x) => x.toFixed(0)).join('/');
    const del = [];
    for (let i = 0; i < 3; i++) {
      del.push(await measure(page, () => {
        const rows = window.__rows;
        const k = rows.filter((r) => r.title === '一般')[0].id;
        window.__grid.applyRows(rows.filter((r) => r.id !== k));
      }));
      await page.waitForTimeout(150);
    }
    res.del = del.map((x) => x.toFixed(0)).join('/');
    if (mode === 'tree') {
      res.collapse = (await measure(page, () => window.__grid.collapseAllTreeRows())).toFixed(0);
      await page.waitForTimeout(150);
      res.expand = (await measure(page, () => window.__grid.expandAllTreeRows())).toFixed(0);
      await page.waitForTimeout(150);
    }
    res.filter = (await measure(page, () => window.__grid.applyState({ filters: { globalText: '佐藤' } }))).toFixed(0);
    await page.waitForTimeout(300);
    res.unfilter = (await measure(page, () => window.__grid.applyState({ filters: { globalText: '' } }))).toFixed(0);
    console.log(mode, JSON.stringify(res));
    await page.close();
  }
  await browser.close();
})();
