const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/orders?order=SO-12&orderOr=SO-149');
  await page.waitForTimeout(800);
  console.log(await page.evaluate(() => ({ shown: window.__hf2.grid.getRowCounts().shown, exp: window.__hf2.rows().filter((r) => (r.orderNo.toLowerCase().includes('so-12') || r.orderNo.toLowerCase().startsWith('so-149')) && r.amount != null && (r.amount < 100 || r.amount >= 5000) && r.orderedAt >= '2026-01-01').length })));
  console.log(logs.filter((l) => !l.includes('DevTools') && !l.includes('HMR')).join('\n') || '(no console)');
  await browser.close();
})();
