// 7. 開閉を localStorage に保存して、読み直しで戻す(行がすぐある / 後から届く)
const { launch, checkTree, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await launch({ query: '?initial=off' });
  const p = await page.evaluate(() => {
    const rows = window.__rows;
    const H = rows.filter((r) => r.title === '本部長');
    const D = rows.find((r) => r.title === '部長' && r.managerId === H[0].id);
    return { H1: H[0], H2: H[1], D };
  });
  await page.locator(`.ssg-body-row[data-row-key="${p.D.id}"] .ssg-tree-toggle`).click();
  await page.waitForTimeout(200);
  await page.locator(`.ssg-body-row[data-row-key="${p.H2.id}"] .ssg-tree-toggle`).click();
  await page.waitForTimeout(400);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('org-chart-grid-state')));
  console.log('保存した closedTreeRows:', saved.closedTreeRows.length, 'D を含む?', saved.closedTreeRows.includes(p.D.id), 'H2 を含む?', saved.closedTreeRows.includes(p.H2.id));
  const before = await page.evaluate(() => Number(document.querySelector('[role="treegrid"]').getAttribute('aria-rowcount')));
  for (const q of ['?depth=2', '?depth=2&async=1', '?depth=all&async=1']) {
    // 保存した状態のまま読み直す
    await page.evaluate((s) => localStorage.setItem('org-chart-grid-state', JSON.stringify(s)), saved);
    await page.evaluate(() => { window.__stateLog = []; });
    await page.goto('http://127.0.0.1:5636/' + q);
    if (q.includes('async')) {
      await page.waitForTimeout(150);
      const mid = await page.evaluate(() => ({ s: window.__grid?.getState().closedTreeRows?.length, ls: JSON.parse(localStorage.getItem('org-chart-grid-state') || '{}').closedTreeRows?.length, log: window.__stateLog.length }));
      console.log(`  ${q}: 行が届く前 getState=${mid.s} localStorage=${mid.ls} onStateChange=${mid.log}`);
    }
    await page.waitForSelector('.ssg-tree-cell');
    await page.waitForTimeout(800);
    const r = await page.evaluate((p) => {
      const g = window.__grid;
      const c = g.getState().closedTreeRows ?? [];
      return { closed: c.length, D: c.includes(p.D.id), H2: c.includes(p.H2.id), rowcount: Number(document.querySelector('[role="treegrid"]').getAttribute('aria-rowcount')), ls: JSON.parse(localStorage.getItem('org-chart-grid-state')).closedTreeRows.length, stateLog: window.__stateLog.map((x) => x?.length) };
    }, p);
    console.log(`${q}: 読み直し後 closed=${r.closed} D閉=${r.D} H2閉=${r.H2} 見える ${r.rowcount - 1}(保存前 ${before - 1}) localStorage=${r.ls} onStateChange=${JSON.stringify(r.stateLog)}`);
    await checkTree(page, `読み直し ${q}`);
  }
  await shot(page, 's7-restore');
  console.log('--- console');
  console.log(logs.join('\n'));
  await browser.close();
})();
