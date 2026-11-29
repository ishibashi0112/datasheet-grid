const { open } = require('./lib.cjs');
const fs = require('fs');
(async () => {
  const { browser, page, logs } = await open();
  const out = async () => page.locator('[data-testid="output"]').textContent();
  const setOpt = async (id, v) => { const c = page.locator(`[data-testid="${id}"]`); if ((await c.isChecked()) !== v) await c.click(); };
  // 1. all on, CSV
  await page.click('[data-testid="export-csv"]');
  const csvAll = await out();
  fs.writeFileSync('out-csv-all.csv', csvAll);
  console.log('--- CSV all (first 8 lines)\n' + csvAll.split('\r\n').slice(0, 8).join('\n'));
  console.log('... last 2 lines\n' + csvAll.split('\r\n').slice(-2).join('\n'));
  // 2. TSV
  await page.click('[data-testid="export-tsv"]');
  const tsv = await out();
  fs.writeFileSync('out-tsv-all.tsv', tsv);
  console.log('--- TSV first 4 lines\n' + tsv.split('\r\n').slice(0, 4).map((l) => l.replace(/\t/g, '⇥')).join('\n'));
  // 3. groups off
  await setOpt('opt-groups', false);
  await page.click('[data-testid="export-csv"]');
  console.log('--- CSV no groups (first 3)\n' + (await out()).split('\r\n').slice(0, 3).join('\n'));
  await setOpt('opt-groups', true);
  // 4. getExportData
  await page.click('[data-testid="export-data"]');
  const data = JSON.parse(await out());
  console.log('--- getExportData columns', data.columns.map((c) => c.key).join(','));
  console.log('columnGroups', JSON.stringify(data.columnGroups));
  console.log('rowKinds', JSON.stringify(data.rowKinds));
  // 5. collapse quarters, export
  await page.click('[data-testid="collapse-quarters"]');
  await page.waitForTimeout(300);
  await page.click('[data-testid="export-csv"]');
  console.log('--- CSV quarters collapsed (first 4)\n' + (await out()).split('\r\n').slice(0, 4).join('\n'));
  await page.click('[data-testid="export-data"]');
  const d2 = JSON.parse(await out());
  console.log('cols', d2.columns.map((c) => c.key).join(','));
  console.log('groups', JSON.stringify(d2.columnGroups));
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
