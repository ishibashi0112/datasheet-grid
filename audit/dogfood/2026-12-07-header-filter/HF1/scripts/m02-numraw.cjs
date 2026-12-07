// 最小再現: number の記述子で raw が空だと second を読まない
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:5771/';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const logs = []; page.on('console', m => logs.push(m.type() + ': ' + m.text())); page.on('pageerror', e => logs.push('pageerror: ' + e.message));
  await page.goto(BASE + 'min.html'); await page.waitForFunction(() => window.__grid); await page.waitForTimeout(300);
  const field = () => page.evaluate(() => { const c = document.querySelector('.ssg-header-filter-cell[data-ssg-header-filter-key="stock"]'); return (c.querySelector('.ssg-header-filter-operator-face')?.textContent ?? '') + ' | ' + (c.querySelector('input')?.value ?? '') + ' | ' + (c.querySelector('.ssg-header-filter-summary')?.textContent ?? ''); });
  for (const raw of ['', '1500 以上']) {
    const f = { kind: 'number', raw, parsed: { mode: 'comparison', operator: '>=', value: 1500 }, second: { join: 'or', condition: { mode: 'comparison', operator: '<', value: 200 } } };
    await page.evaluate((f) => window.__grid.applyState({ filters: { globalText: '', columnFilters: { stock: f } } }), f);
    await page.waitForTimeout(500);
    const r = await page.evaluate(() => ({ shown: window.__grid.getRowCounts().shown, exp: window.__rows.filter(r => r.stock >= 1500 || r.stock < 200).length, expFirstOnly: window.__rows.filter(r => r.stock >= 1500).length, state: JSON.stringify(window.__grid.getState().filters.columnFilters.stock) }));
    console.log(`raw=${JSON.stringify(raw)}: shown ${r.shown} / 期待(>=1500 or <200) ${r.exp} / 1 つ目だけなら ${r.expFirstOnly} | 欄 ${await field()} | state ${r.state}`);
  }
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')));
  await browser.close();
})();
