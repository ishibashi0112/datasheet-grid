const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ init: () => { if (!sessionStorage.getItem('x')) { localStorage.removeItem('g5-schedule-state'); sessionStorage.setItem('x', '1'); } } });
  const r = await page.evaluate(() => {
    const g = window.g5grid.current;
    g.setColumnGroupOpen('feb', false);
    const a = JSON.stringify(g.getState().closedColumnGroups);
    g.setColumnGroupOpen('mar', false);
    const b = JSON.stringify(g.getState().closedColumnGroups);
    // 1 月の開閉ボタンのアプリ実装と同じく、getState を見て反転
    const closed = g.getState().closedColumnGroups;
    g.setColumnGroupOpen('feb', closed.includes('feb'));
    const c = JSON.stringify(g.getState().closedColumnGroups);
    return { a, b, c };
  });
  console.log(r);
  await page.waitForTimeout(300);
  console.log('after render', await page.evaluate(() => JSON.stringify(window.g5grid.current.getState().closedColumnGroups)), (await page.textContent('[data-testid=log]')).replace(/\s+/g, ' '));
  await browser.close();
})();
