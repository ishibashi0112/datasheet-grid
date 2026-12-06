const { open, waitLoaded, SHOTS } = require('./lib.cjs');
const fs = require('fs');
(async () => {
  const { browser, page, logs } = await open({ context: { acceptDownloads: true } });
  await page.goto('http://localhost:5681/?page=3&size=20');
  await waitLoaded(page);
  // 絞り込み: グローバルに「山田」
  await page.getByPlaceholder('グローバルフィルター').fill('山田');
  await page.waitForTimeout(600);
  await page.evaluate(() => window.__pg1.grid.current.setPage(2));
  await page.waitForTimeout(200);
  console.log('info', JSON.stringify(await page.evaluate(() => window.__pg1.grid.current.getPageInfo())));
  for (const name of ['CSV(全部)', 'CSV(今のページ)']) {
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name }).click()]);
    const p = await dl.path();
    const text = fs.readFileSync(p, 'utf8').replace(/^﻿/, '');
    const lines = text.trim().split(/\r?\n/);
    console.log(name, dl.suggestedFilename(), 'lines', lines.length, '|', lines[0], '|', lines[1], '|', lines[lines.length - 1]);
  }
  // ハンドル: getExportData page
  const ed = await page.evaluate(() => { const g = window.__pg1.grid.current; const a = g.getExportData({ scope: 'page' }); const b = g.getExportData({ scope: 'view' }); return [a.rows.length, b.rows.length, a.rows[0]?.[0], a.rows[a.rows.length - 1]?.[0]]; });
  console.log('getExportData page/view', JSON.stringify(ed));
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
