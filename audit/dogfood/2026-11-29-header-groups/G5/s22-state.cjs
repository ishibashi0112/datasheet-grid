// applyState / getState / onColumnGroupOpenChange / onStateChange の回数
const { open } = require('./lib.cjs');
const resetOnce = () => {
  if (!sessionStorage.getItem('x')) {
    localStorage.removeItem('g5-schedule-state');
    sessionStorage.setItem('x', '1');
  }
};
(async () => {
  const { browser, page, logs } = await open({ init: resetOnce });
  const st = async (label) =>
    console.log(label, '| log:', (await page.textContent('[data-testid=log]')).replace(/\s+/g, ' '), '|', await page.textContent('[data-testid=statecount]'), '| state.closed=', JSON.stringify(await page.evaluate(() => window.g5grid.current.getState().closedColumnGroups)));
  await st('initial');
  await page.evaluate(() => window.g5grid.current.applyState({ closedColumnGroups: ['feb', 'mar'] }));
  await page.waitForTimeout(400);
  await st('applyState feb,mar');
  await page.evaluate(() => window.g5grid.current.applyState({ closedColumnGroups: ['feb', 'mar'] }));
  await page.waitForTimeout(400);
  await st('applyState same again');
  await page.evaluate(() => window.g5grid.current.setColumnGroupOpen('feb', false));
  await page.waitForTimeout(400);
  await st('setColumnGroupOpen feb false (already closed)');
  await page.evaluate(() => window.g5grid.current.setColumnGroupOpen('plan', false));
  await page.waitForTimeout(400);
  await st('setColumnGroupOpen on non-collapsible plan');
  await page.evaluate(() => window.g5grid.current.setColumnGroupOpen('nope', false));
  await page.waitForTimeout(400);
  await st('setColumnGroupOpen on missing key');
  await page.evaluate(() => window.g5grid.current.applyState({ closedColumnGroups: ['plan', 'nope', 'jan'] }));
  await page.waitForTimeout(400);
  await st('applyState with non-collapsible + missing');
  // 同じ処理の中で読む
  const sync = await page.evaluate(() => {
    const g = window.g5grid.current;
    g.setColumnGroupOpen('mar', true);
    return JSON.stringify(g.getState().closedColumnGroups);
  });
  console.log('getState right after setColumnGroupOpen (same tick):', sync);
  // 列の幅も含めて状態を往復
  const s = await page.evaluate(() => JSON.stringify(window.g5grid.current.getState()));
  console.log('getState keys:', Object.keys(JSON.parse(s)).join(','));
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
