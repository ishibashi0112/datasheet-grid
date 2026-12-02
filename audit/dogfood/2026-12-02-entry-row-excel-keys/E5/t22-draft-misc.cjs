// 下書きがあるときの Ctrl+Z・↑・列見出しで並べ替え・行のチェックボックス・選んだ行を消す
const { open, changes, rowsLen } = require('./lib.cjs');
const { cell, addLine } = require('./flowlib.cjs');
(async () => {
  const run = async (label, fn) => {
    const { browser, page, logs } = await open('?rows=30', { height: 820 });
    const a1 = await addLine(page, 'pre-1', '先に足した行', 1);
    await page.click('#btn-add'); await page.keyboard.type('draft-1'); await page.keyboard.press('Tab'); await page.waitForTimeout(100);
    await fn(page, a1);
    await page.waitForTimeout(300);
    const c = await changes(page);
    console.log(label.padEnd(36), JSON.stringify({ rows: await rowsLen(page), codes: await page.evaluate(() => window.__e5.rows().slice(-2).map((r) => r.code)), state: await page.evaluate(() => document.querySelector('.ssg-body-row--new[data-pane=left]')?.getAttribute('data-ssg-new-row') ?? 'not rendered'), draftCode: await page.evaluate(() => document.querySelector('.ssg-body-row--new[data-pane=left] [data-ssg-col-key=code]')?.textContent), added: c.added.map((a) => a.row.code), active: await page.evaluate(() => window.__e5.grid().getActiveCell()) }), logs.length ? logs.map((l) => l.split('\n')[0].slice(0, 120)) : '');
    await browser.close();
  };
  await run('Ctrl+Z with draft (not editing)', async (p) => { await p.keyboard.press('Control+z'); });
  await run('Ctrl+Z twice', async (p) => { await p.keyboard.press('Control+z'); await p.keyboard.press('Control+z'); });
  await run('ArrowUp from draft', async (p) => { await p.keyboard.press('ArrowUp'); });
  await run('click header to sort', async (p) => { await p.click('.ssg-header-row [data-ssg-col-key=qty], [role=columnheader][data-ssg-col-key=qty]'); });
  await run('applyState sort (handle)', async (p) => { await p.evaluate(() => window.__e5.grid().applyState({ sort: [{ columnKey: 'qty', direction: 'desc' }] })); });
  await run('row checkbox click + remove', async (p) => { await p.click('.ssg-body-row[data-pane=left][data-row-key="L-000030"] .ssg-row-checkbox'); await p.click('#btn-remove'); });
  await run('applyRows (outside, remove 1)', async (p) => { await p.evaluate(() => { const g = window.__e5.grid(); g.applyRows(window.__e5.rows().slice(1)); }); });
  await run('revertChanges (handle)', async (p) => { await p.evaluate(() => window.__e5.grid().revertChanges()); });
  await run('markChangesSaved (handle)', async (p) => { await p.evaluate(() => window.__e5.grid().markChangesSaved()); });
  await run('focusNewRow again', async (p) => { await p.evaluate(() => window.__e5.grid().focusNewRow()); });
})();
