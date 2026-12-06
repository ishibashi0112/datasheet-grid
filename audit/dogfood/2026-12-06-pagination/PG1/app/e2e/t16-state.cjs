const { open, waitLoaded, SHOTS } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await page.goto('http://localhost:5681/?page=2&size=50');
  await waitLoaded(page);
  console.log('getState', JSON.stringify(await page.evaluate(() => window.__pg1.grid.current.getState())));
  await page.click('.ssg-pager--bar .ssg-pager-button--next');
  await page.waitForTimeout(400);
  console.log('live', JSON.stringify(await page.evaluate(() => document.querySelector('.ssg-pager [aria-live]')?.textContent)));
  await page.evaluate(() => window.__pg1.grid.current.applyState({ sort: [{ columnKey: 'qty', direction: 'desc' }], page: 4 }));
  await page.waitForTimeout(300);
  console.log('applyState sort+page4', JSON.stringify(await page.evaluate(() => window.__pg1.grid.current.getPageInfo())), JSON.stringify(await page.evaluate(() => window.__pg1.grid.current.getState().sort)));
  await page.evaluate(() => window.__pg1.grid.current.applyState({ filters: { globalText: '至急' }, page: 2 }));
  await page.waitForTimeout(700);
  console.log('applyState filter+page2', JSON.stringify(await page.evaluate(() => window.__pg1.grid.current.getPageInfo())));
  await page.evaluate(() => window.__pg1.grid.current.applyState({ pageSize: 20 }));
  await page.waitForTimeout(300);
  console.log('applyState pageSize20', JSON.stringify(await page.evaluate(() => window.__pg1.grid.current.getPageInfo())));
  // 行選択のチェックボックスは無いので、選択の API で
  console.log('last onStateChange', JSON.stringify(await page.evaluate(() => { const l = window.__pg1.log.stateChanges; const s = l[l.length - 1]; return { page: s.page, pageSize: s.pageSize, n: l.length }; })));
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
