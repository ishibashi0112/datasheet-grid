// 回避策の候補: 保存の前にアクティブセルを入力行の外へ動かす / グリッドへフォーカスを戻してから外す
const { open, rowsLen } = require('./lib.cjs');
(async () => {
  const tries = {
    'setActiveCell({row:0,col:0}) sync getChanges': async (p) => p.evaluate(() => { const g = window.__e5.grid(); g.setActiveCell({ row: 0, col: 0 }); return g.getChanges().addedCount; }),
    'selectCell + await frame': async (p) => p.evaluate(async () => { const g = window.__e5.grid(); g.selectCell(0, 0); await Promise.resolve(); await new Promise((r) => requestAnimationFrame(r)); return g.getChanges().addedCount; }),
    'grid.focus() then blur via outside focus': async (p) => p.evaluate(async () => { const g = window.__e5.grid(); g.focus(); document.getElementById('subject').focus(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return g.getChanges().addedCount; }),
  };
  for (const [label, fn] of Object.entries(tries)) {
    const { browser, page } = await open('?rows=30');
    await page.click('#btn-add'); await page.keyboard.type('w-1'); await page.click('#subject'); await page.waitForTimeout(200);
    const added = await fn(page); await page.waitForTimeout(200);
    console.log(label.padEnd(42), 'addedCount', added, 'rows', await rowsLen(page), 'newRow', await page.evaluate(() => document.querySelector('.ssg-body-row--new[data-pane=left]')?.getAttribute('data-ssg-new-row') ?? 'not rendered'));
    await browser.close();
  }
})();
