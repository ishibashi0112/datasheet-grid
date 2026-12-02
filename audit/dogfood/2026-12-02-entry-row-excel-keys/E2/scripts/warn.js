const { open, reset, printLogs, cellR } = require('./lib');
(async () => {
  await reset('never');
  const { browser, page, logs } = await open({ path: '/warn' });
  const k = page.keyboard;
  const n0 = logs.length;
  const r = await page.evaluate(() => ({ focus: window.__grid.focusNewRow(), changes: window.__grid.getChanges() }));
  console.log('focusNewRow ->', r.focus, 'getChanges ->', JSON.stringify(r.changes));
  await page.evaluate(() => { window.__grid.markChangesSaved(); window.__grid.revertChanges(); });
  // cut & paste works without the excelShortcuts feature?
  await (await cellR(page, 'exp-00002', 'memo')).click();
  await k.press('Control+x');
  await (await cellR(page, 'exp-00005', 'memo')).click();
  await k.press('Control+v');
  await page.waitForTimeout(200);
  console.log('memo 2 / 5 after cut-paste', await page.evaluate(() => [window.__rows[1].memo, window.__rows[4].memo]));
  await (await cellR(page, 'exp-00010', 'amount')).click();
  await k.press('Shift+ArrowDown');
  await k.press('Control+d');
  await page.waitForTimeout(200);
  console.log('Ctrl+D (no feature): amounts 10/11', await page.evaluate(() => [window.__rows[9].amount, window.__rows[10].amount]), 'url', page.url());
  console.log('--- logs after initial render:');
  printLogs(logs.slice(n0), (l) => l.type !== 'info' && !l.text.includes('HMR') && !l.text.includes('Fast Refresh'));
  await browser.close();
})();
