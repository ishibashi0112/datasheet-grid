// 括弧の要約・かつ・日付の > ・aria
const { open, counts, filters, filterInput } = require('../pw/lib.cjs');
const { createHandovers } = require('../pw/data.cjs');
const all = createHandovers(20000);
(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '');
  const out = [];
  const chips = () => page.evaluate(() => [...document.querySelectorAll('.ssg-filter-chip, [class*="chip-bar"] [class*="chip"]')].map((c) => c.textContent.trim()).filter((t) => t.length > 2).slice(0, 3));
  const cell = (k) => page.evaluate((k) => document.querySelector(`[data-ssg-header-filter-key="${k}"]`).innerText.split('\n')[0], k);
  // (1) 選んだ値もある「または」
  await page.evaluate(() => window.__grid.applyState({ filters: { columnFilters: { count: { kind: 'numberSet', condition: { mode: 'comparison', operator: '<', value: 3 }, set: { values: ['0', '1', '25'] }, second: { join: 'or', condition: { mode: 'comparison', operator: '>=', value: 25 } } } } } }));
  await page.waitForTimeout(400);
  out.push(`または + 選んだ値: shown=${(await counts(page)).shown} exp=${all.filter((r) => r.count !== null && (r.count < 3 || r.count >= 25) && [0, 1, 25].includes(r.count)).length} 欄=${await cell('count')} chips=${JSON.stringify(await chips())}`);
  // (2) かつ(日付の範囲を 2 つで)
  await page.evaluate(() => window.__grid.applyState({ filters: { columnFilters: { date: { kind: 'dateSet', condition: { mode: 'onOrAfter', value: '2026-11-01' }, set: null, second: { join: 'and', condition: { mode: 'onOrBefore', value: '2026-11-15' } } } } } }));
  await page.waitForTimeout(400);
  out.push(`日付 かつ: shown=${(await counts(page)).shown} exp=${all.filter((r) => r.date >= '2026-11-01' && r.date <= '2026-11-15').length} 欄=${await cell('date')} chips=${JSON.stringify(await chips())}`);
  // (3) 日付の欄に >12/1 と <12/1
  await page.evaluate(() => window.__grid.applyState({ filters: { columnFilters: {} } }));
  await page.waitForTimeout(300);
  for (const t of ['>12/1', '<12/1', '>=2026/12/1', '12/1〜12/3', '20261205', '2/30', '!=12/1']) {
    const inp = await filterInput(page, 'date');
    await inp.click(); await page.keyboard.press('Control+a'); await page.keyboard.type(t); await page.keyboard.press('Enter');
    await page.waitForTimeout(200);
    out.push(`日付の欄に ${t}: invalid=${await inp.evaluate((e) => e.classList.contains('ssg-header-filter-input--invalid'))} f=${JSON.stringify((await filters(page)).columnFilters.date?.condition ?? null)} shown=${(await counts(page)).shown}`);
  }
  // (4) aria
  out.push('aria=' + JSON.stringify(await page.evaluate(() => { const rows = [...document.querySelectorAll('[role="row"]')]; return { rowcount: document.querySelector('[aria-rowcount]')?.getAttribute('aria-rowcount'), first: rows.slice(0, 4).map((r) => `${r.getAttribute('aria-rowindex')}:${r.className.split(' ')[0]}`), filterCell: (() => { const c = document.querySelector('.ssg-header-filter-cell'); return `${c.getAttribute('role')} colindex=${c.getAttribute('aria-colindex')}`; })(), tabindexes: [...new Set([...document.querySelectorAll('.ssg-header-filter-row input, .ssg-header-filter-row button, .ssg-header-filter-row select')].map((e) => e.getAttribute('tabindex')))] }; })));
  console.log(out.join('\n'));
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).map((l) => l.split('\n')[0].slice(0, 200)).join('\n'));
  await browser.close();
})();
