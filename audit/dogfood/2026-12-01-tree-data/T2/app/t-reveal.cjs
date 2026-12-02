const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open('?arrive=0');
  await page.click('[data-testid=reveal]');
  await L.settle(page, 600);
  await L.verify(page, {}, 'after reveal');
  const info = await page.evaluate(() => ({
    revealViewRow: window.__revealViewRow,
    viewRowNow: window.__t2.grid().getViewRowIndex('deep-file'),
    active: window.__t2.grid().getActiveCell(),
    events: window.__t2.treeOpenEvents,
    rendered: !!document.querySelector('.ssg-body-row[data-pane="center"][data-row-key="deep-file"]'),
    status: document.querySelector('[data-testid=status]').textContent,
  }));
  console.log(JSON.stringify(info));
  const box = await L.rowBox(page, 'deep-file');
  console.log('deep-file box', JSON.stringify(box));
  await L.shot(page, 'reveal-deep');
  // 2 回目: 一度全部閉じて、もう一度
  await page.click('[data-testid=collapse-all]');
  await L.settle(page, 300);
  await page.evaluate(() => (window.__t2.treeOpenEvents.length = 0));
  await page.click('[data-testid=reveal]');
  await L.settle(page, 600);
  console.log(JSON.stringify(await page.evaluate(() => ({ revealViewRow: window.__revealViewRow, viewRowNow: window.__t2.grid().getViewRowIndex('deep-file'), active: window.__t2.grid().getActiveCell(), nEvents: window.__t2.treeOpenEvents.length, status: document.querySelector('[data-testid=status]').textContent }))));
  await L.verify(page, {}, 'after reveal 2');
  console.log('LOGS\n' + logs.join('\n'));
  await browser.close();
})();
