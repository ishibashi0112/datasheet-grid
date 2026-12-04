// 開発時の知らせ: 1,000 個を超える飾り・markChangesSaved / applyRows asSaved・baseline の差し替え・store の options
const { open } = require('./lib.cjs');
(async () => {
  const mode = process.argv[2] || 'signal';
  const { browser, page, logs } = await open(`http://localhost:5675/?presence=off&rows=${mode}`);
  const mark = (l) => logs.push(`---- ${l}`);
  mark('1001 decorations');
  await page.evaluate(() => { const a = window.__app; const keys = a.rawRows().map((r) => r.id); a.setExtra(keys.slice(0, 1001).map((k, i) => ({ id: 'd' + i, rowKeys: [k], columnKeys: ['memo'] }))); a.flush(); });
  await page.waitForTimeout(500);
  const t0 = Date.now();
  for (let i = 0; i < 10; i++) { await page.mouse.wheel(0, 400); await page.waitForTimeout(30); }
  mark(`scroll with 1001 decos ${Date.now() - t0}ms`);
  await page.evaluate(() => { window.__app.setExtra([]); window.__app.flush(); });
  mark('markChangesSaved');
  await page.evaluate(() => window.__app.grid.markChangesSaved());
  await page.evaluate(() => window.__app.grid.markChangesSaved());
  mark('applyRows asSaved');
  await page.evaluate(() => window.__app.grid.applyRows(window.__app.rawRows(), { asSaved: true }));
  mark('toggle options');
  for (const l of ['変更だけ', '前の値', '削除の行', '変更だけ', '前の値', '削除の行']) { await page.locator('label', { hasText: l }).locator('input').click(); await page.waitForTimeout(150); }
  mark('baseline swap');
  await page.evaluate(() => { const a = window.__app; a.setBaseline(JSON.parse(JSON.stringify(a.rawRows()))); a.flush(); });
  await page.waitForTimeout(300);
  await page.evaluate(() => { const a = window.__app; a.setBaseline(a.published); a.flush(); });
  await page.waitForTimeout(300);
  mark('trackChanges baseline removed? (not possible in app) / end');
  console.log(logs.filter((l) => !l.includes('[vite]') && !/agent repair|what it means|deeper evidence|in <App>|at http|HUGE_FAN_IN/.test(l)).join('\n').slice(0, 4000));
  await browser.close();
})();
