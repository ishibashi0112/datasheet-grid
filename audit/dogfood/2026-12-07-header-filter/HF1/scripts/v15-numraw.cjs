const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ query: '?motion=off' });
  const base = "r.code.toLowerCase().startsWith('el-') && r.name.includes('センサー') && r.name.toLowerCase().endsWith('m12')";
  for (const v of ['r.stock == null', 'r.stock === 0', '(r.stock == null || r.stock === 0)']) console.log(v, await L.expectCount(page, `r => ${base} && ${v}`));
  const hf = (k) => page.evaluate((k) => { const c = document.querySelector(`.ssg-header-filter-cell[data-ssg-header-filter-key="${k}"]`); return (c.querySelector('.ssg-header-filter-operator-face')?.textContent ?? '') + '|' + (c.querySelector('input')?.value ?? '') + '|' + (c.querySelector('.ssg-header-filter-summary')?.textContent ?? ''); }, k);
  const chips = () => page.evaluate(() => [...document.querySelectorAll('.ssg-filter-chip-label')].map((c) => c.textContent.trim()).join(' / '));
  const cases = {
    'raw "" + blank + or =0': { kind: 'number', raw: '', parsed: { mode: 'blank' }, second: { join: 'or', condition: { mode: 'comparison', operator: '=', value: 0 } } },
    'raw "(空白)" + blank + or =0': { kind: 'number', raw: '(空白)', parsed: { mode: 'blank' }, second: { join: 'or', condition: { mode: 'comparison', operator: '=', value: 0 } } },
    'raw "" + >=4000 + or =0': { kind: 'number', raw: '', parsed: { mode: 'comparison', operator: '>=', value: 4000 }, second: { join: 'or', condition: { mode: 'comparison', operator: '=', value: 0 } } },
    'raw "" + >=4000 only': { kind: 'number', raw: '', parsed: { mode: 'comparison', operator: '>=', value: 4000 } },
    'raw only ">=4000"': { kind: 'number', raw: '>=4000' },
  };
  for (const [label, f] of Object.entries(cases)) {
    await page.evaluate((f) => window.__grid.applyState({ filters: { globalText: '', columnFilters: { stock: f } } }), f);
    await L.settle(page, 500);
    console.log(label, '→ shown', (await L.counts(page)).shown, '| state', JSON.stringify((await L.filters(page)).columnFilters.stock), '| field', await hf('stock'), '| chip', await chips());
  }
  for (const v of ['r.stock == null', 'r.stock === 0', '(r.stock == null || r.stock === 0)', 'r.stock >= 4000', '(r.stock >= 4000 || r.stock === 0)']) console.log('exp all rows', v, await L.expectCount(page, `r => ${v}`));
  console.log(logs);
  await browser.close();
})();
