const L = require('./lib.cjs');
const mk = (id, parentId, name, kind) => ({ id, parentId, name, kind, ext: kind === 'file' ? 'txt' : '', size: kind === 'file' ? 100 : null, type: kind === 'file' ? 'テキスト' : 'フォルダ', modifiedAt: Date.now(), owner: '佐藤' });
(async () => {
  for (const mode of ['default', 'afterApplyState', 'afterExpandCollapseAll']) {
    const { browser, page } = await L.open('?arrive=0');
    if (mode === 'afterApplyState') await page.evaluate(() => { const g = window.__t2.grid(); g.applyState(g.getState()); });
    if (mode === 'afterExpandCollapseAll') { await page.click('[data-testid=expand-all]'); await L.settle(page, 300); await page.click('[data-testid=collapse-all]'); await L.settle(page, 300); await page.evaluate(() => { const g = window.__t2.grid(); const home = window.__t2.rows()[0]; }); }
    await L.settle(page, 300);
    const homeId = await page.evaluate(() => window.__t2.rows().find((r) => r.name === 'ホーム' && !r.parentId).id);
    if (mode === 'afterExpandCollapseAll') await page.evaluate((h) => window.__t2.grid().setTreeRowOpen(h, true), homeId);
    await L.settle(page, 200);
    const before = await page.evaluate(() => document.querySelector('.ssg-scroll-container').getAttribute('aria-rowcount'));
    await page.evaluate(([h, rows]) => window.__addRows(rows), [homeId, [mk('newfolder', homeId, '新しいフォルダ', 'folder'), mk('newfolder-1', 'newfolder', '中のファイル.txt', 'file')]]);
    await L.settle(page, 400);
    const r = await page.evaluate(() => ({ exp: document.querySelector('.ssg-body-row[data-pane="center"][data-row-key="newfolder"]')?.getAttribute('aria-expanded'), rc: document.querySelector('.ssg-scroll-container').getAttribute('aria-rowcount'), closedLen: window.__t2.grid().getState().closedTreeRows.length }));
    console.log(mode, 'rowcount before', before, '→', JSON.stringify(r));
    await browser.close();
  }
})();
