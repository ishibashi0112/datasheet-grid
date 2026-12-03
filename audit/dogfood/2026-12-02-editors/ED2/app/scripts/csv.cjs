const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/');
  const csv = await page.evaluate(() => { const r = window.__grid.exportCsv(); return typeof r === 'string' ? r : JSON.stringify(r); });
  console.log(csv.split('\n').slice(0, 4).join('\n'));
  const lines = csv.split('\n');
  console.log('row with Smith:', lines.find((l) => l.includes('x001')));
  console.log(logs.join('\n'));
  await browser.close();
})();
