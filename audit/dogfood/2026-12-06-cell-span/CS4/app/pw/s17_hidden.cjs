const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  // 小計の行の隠れた列(単位)に値を入れておく
  await page.evaluate(() => window.__app.grid().applyRows((prev) => prev.map((r) => (r.id === 'INV-2026-0001-S' ? { ...r, unit: '式' } : r))));
  await page.waitForTimeout(300);
  let c = await L.cellBox(page, 'INV-2026-0001-S', 'itemCode');
  await page.mouse.click(c.x + 100, c.y + 10);
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(300);
  const clip = await L.readClipboard(page);
  console.log('subtotal copy TSV', JSON.stringify(clip['text/plain']), 'html has 式?', (clip['text/html'] || '').includes('式'));
  console.log('export row', JSON.stringify(await page.evaluate(() => window.__app.grid().getExportData({ rows: { start: 2, count: 1 } }).rows[0].map((c) => c.text))));
  // INV-6 の小計へ貼る(隠れた所に「式」が来る)
  c = await L.showCell(page, 'INV-2026-0006-S', 'itemCode');
  await page.mouse.click(c.x + 100, c.y + 10);
  await L.clearLog(page);
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(400);
  console.log('paste onto other subtotal ->', JSON.stringify(await L.lastLog(page)));
  // 単一の結合(見出しつき)を同じ表の別の結合へ
  c = await L.showCell(page, 'INV-2026-0001-1', 'customer', 'start');
  await page.mouse.click(c.x + 30, c.y + 10);
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(300);
  console.log('merged copy', JSON.stringify((await L.readClipboard(page))['text/plain']));
  c = await L.showCell(page, 'INV-2026-0006-1', 'customer');
  await page.mouse.click(c.x + 30, c.y + 10);
  await L.clearLog(page);
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(400);
  console.log('paste merged (with header) onto INV-6 ->', JSON.stringify(await L.lastLog(page)), await L.rowsOf(page, 'INV-2026-0006'));
  // 下書きの表へ同じ物を貼る
  const dc = await page.evaluate(() => { const el = document.querySelectorAll('.ssg-root')[1].querySelector('[data-row-index="0"] [data-ssg-col-key="customer"]'); const r = el.getBoundingClientRect(); return { x: r.x, y: r.y }; });
  await page.mouse.click(dc.x + 20, dc.y + 10);
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(400);
  console.log('draft', await page.evaluate(() => window.__app.draft().getExportData({ scope: 'raw' }).rows.slice(0, 5).map((r) => r.map((c) => c.text).join('|'))));
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
