const { open, rowsLen } = require('./lib.cjs');
(async () => {
  const cases = [
    ['data row active', async (p) => { await p.click('.ssg-body-row[data-pane=center][data-row-key="L-000020"] [data-ssg-col-key=name]'); }],
    ['empty input row active', async (p) => { await p.click('#btn-add'); }],
    ['draft (not editing)', async (p) => { await p.click('#btn-add'); await p.keyboard.type('h-1'); await p.keyboard.press('Tab'); }],
  ];
  for (const [label, pre] of cases) {
    const { browser, page } = await open('?rows=30');
    await pre(page); await page.waitForTimeout(150);
    const r = await page.evaluate(async () => { const g = window.__e5.grid(); const before = g.getActiveCell(); g.setActiveCell({ row: 2, col: 1 }); await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))); return { before, after: g.getActiveCell() }; });
    console.log(label.padEnd(24), JSON.stringify(r), 'rows', await rowsLen(page), 'newRow', await page.evaluate(() => document.querySelector('.ssg-body-row--new[data-pane=left]')?.getAttribute('data-ssg-new-row') ?? 'not rendered'));
    await browser.close();
  }
})();
