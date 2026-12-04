const { open, call, shot, sleep } = require('./lib.cjs');
const J = (x) => JSON.stringify(x);
(async () => {
  const { browser, page, logs } = await open();
  await page.evaluate(() => { window.__server.readFail = 'never'; window.__server.writeFail = 'never'; });
  await sleep(800);
  const st = async (label) => {
    const s = await page.evaluate(() => { const g = window.__app.grid(); const sp = g.getScrollPosition?.(); return { active: g.getActiveCell(), keyAt: g.getActiveCell() ? g.getRowKey(g.getActiveCell().rowIndex) : null, scroll: sp, firstRow: document.querySelector('.ssg-body-row[data-row-key]')?.getAttribute('data-row-key') }; });
    console.log(label, J(s));
  };
  console.log('A go index 50', J(await call(page, 'orders_go_to_row', { rowKey: null, index: 50, column: 'amount' })));
  await sleep(500); await st('  after A');
  console.log('B go index 150 (block 1 not loaded)', J(await call(page, 'orders_go_to_row', { rowKey: null, index: 150, column: null })));
  await sleep(1200); await st('  after B');
  console.log('C go index 30000', J(await call(page, 'orders_go_to_row', { rowKey: null, index: 30000, column: null })));
  await sleep(1200); await st('  after C');
  await shot(page, 't2-afterC');
  console.log('D go rowKey 25000 (not loaded)', J(await call(page, 'orders_go_to_row', { rowKey: 25000, index: null, column: null })));
  await sleep(1200); await st('  after D');
  console.log('E go rowKey "3" string', J(await call(page, 'orders_go_to_row', { rowKey: '3', index: null, column: 'memo' })));
  await sleep(800); await st('  after E');
  console.log('F handle scrollToRow(30000)', J(await page.evaluate(() => { window.__app.grid().scrollToRow(30000, { align: 'center' }); return true; })));
  await sleep(1500); await st('  after F');
  console.log('F2 read 30000', J(await call(page, 'orders_read_rows', { start: 30000, count: 3, columns: ['orderNo'] })));
  console.log('G go index 30001 (now loaded)', J(await call(page, 'orders_go_to_row', { rowKey: null, index: 30001, column: null })));
  await sleep(500); await st('  after G');
  // gap test: block 299 not loaded, block 300 loaded? read 29990..30010
  console.log('H read 29950 count 50 (straddles unloaded/loaded?)', J(await call(page, 'orders_read_rows', { start: 29950, count: 50, columns: ['orderNo'] })));
  console.log('I read 29890 count 20', J(await call(page, 'orders_read_rows', { start: 29890, count: 20, columns: ['orderNo'] })));
  console.log('both & neither', J(await call(page, 'orders_go_to_row', { rowKey: 1, index: 5, column: null })), J(await call(page, 'orders_go_to_row', { rowKey: null, index: null, column: null })));
  console.log('loaded blocks', J(await page.evaluate(() => window.__server.readLog.map((r) => r.startIndex))));
  await shot(page, 't2-end');
  console.log('LOGS:\n' + logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools') && !l.includes('registerGridAgentTools')).join('\n').slice(0, 3000));
  await browser.close();
})();
