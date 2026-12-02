// EFFECT_WRITES_OWN_SOURCE "newRow" の条件をしぼる
const { open } = require('./lib.cjs');
(async () => {
  const cases = [
    ['newRow on, active none, remove first', '?rows=50', async (p) => {}],
    ['newRow on, active data row, remove first', '?rows=50', async (p) => { await p.click('.ssg-body-row[data-row-key="L-000002"] [data-ssg-col-key=name]'); }],
    ['newRow on, active input row, remove first', '?rows=50', async (p) => { await p.click('#btn-add'); }],
    ['newRow off, active data row, remove first', '?rows=50&newRow=0', async (p) => { await p.click('.ssg-body-row[data-row-key="L-000002"] [data-ssg-col-key=name]'); }],
    ['newRow on, active data row, add row via applyRows', '?rows=50', async (p) => { await p.click('.ssg-body-row[data-row-key="L-000002"] [data-ssg-col-key=name]'); }, 'add'],
    ['newRow on, active data row, setRows (outside) remove', '?rows=50', async (p) => { await p.click('.ssg-body-row[data-row-key="L-000002"] [data-ssg-col-key=name]'); }, 'outside'],
  ];
  for (const [label, q, pre, kind] of cases) {
    const { browser, page, logs } = await open(q);
    await pre(page); await page.waitForTimeout(150);
    const n0 = logs.length;
    await page.evaluate((kind) => {
      const g = window.__e5.grid(); const rows = window.__e5.rows();
      if (kind === 'add') g.applyRows([...rows, { id: 'zz-1', code: 'ZZ', name: 'x', qty: 1, unitPrice: 1, category: null, dueDate: null }]);
      else if (kind === 'outside') window.__e5.setRowsOutside?.(rows.slice(1));
      else g.applyRows(rows.slice(1));
    }, kind);
    await page.waitForTimeout(300);
    const fresh = logs.slice(n0).map((l) => l.split('\n')[0].slice(0, 110));
    console.log(label, '=>', fresh.length ? fresh.join(' || ') : '(なし)');
    await browser.close();
  }
})();
