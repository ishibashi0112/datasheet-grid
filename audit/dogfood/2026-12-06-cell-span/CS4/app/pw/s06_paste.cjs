const L = require('./lib.cjs');
const draftRows = (page) => page.evaluate(() => {
  // 下書きの表の行は DOM から読む(state は持っていないので getExportData を使う)
  const d = window.__app.draft();
  return d.getExportData({ scope: 'raw' }).rows.slice(0, 6).map((r) => r.map((c) => c.text).join('|'));
});
(async () => {
  const { browser, page, logs } = await L.open();
  // d. INV-1 の範囲を見出しつきでコピーして、下書きの表へ貼る
  let a = await L.showCell(page, 'INV-2026-0001-1', 'invoiceNo', 'start');
  await page.mouse.click(a.x + 20, a.y + 10);
  let b = await L.cellBox(page, 'INV-2026-0001-S', 'amount');
  await L.shiftClick(page, b.x + 20, b.y + 10);
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(300);
  const draftCell = await page.evaluate(() => { const el = document.querySelectorAll('.ssg-root')[1].querySelector('[data-row-index="0"] [data-ssg-col-key="invoiceNo"]'); const r = el.getBoundingClientRect(); return { x: r.x, y: r.y }; });
  await page.mouse.click(draftCell.x + 20, draftCell.y + 10);
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(400);
  console.log('d. draft after paste', await draftRows(page));
  // e. INV-1 の 取引先..単価(B1:F3)をコピーして INV-6 の取引先へ貼る
  a = await L.showCell(page, 'INV-2026-0001-1', 'customer', 'start');
  await page.mouse.click(a.x + 20, a.y + 10);
  b = await L.cellBox(page, 'INV-2026-0001-S', 'itemCode');
  await L.shiftClick(page, b.x + b.w - 20, b.y + 10);
  console.log('e. range', await L.state(page));
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(300);
  console.log('   clip', JSON.stringify((await L.readClipboard(page))['text/plain']));
  console.log('   INV-6 before', await L.rowsOf(page, 'INV-2026-0006'));
  a = await L.showCell(page, 'INV-2026-0006-1', 'customer');
  await page.mouse.click(a.x + 20, a.y + a.h / 2);
  await L.clearLog(page);
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(400);
  console.log('   paste ->', JSON.stringify(await L.lastLog(page)));
  console.log('   INV-6 after', await L.rowsOf(page, 'INV-2026-0006'));
  console.log('   state', await L.state(page));
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  console.log('   INV-6 after undo', await L.rowsOf(page, 'INV-2026-0006'));
  // f. Excel から写したような、行ごとに違う取引先 7 行を INV-2 の結合へ貼る
  a = await L.showCell(page, 'INV-2026-0002-1', 'customer');
  await page.mouse.click(a.x + 20, a.y + a.h / 2);
  await page.evaluate(() => navigator.clipboard.writeText('C-03\nC-04\nC-05\nC-03\nC-03\nC-03\nC-03'));
  await L.clearLog(page);
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(400);
  console.log('f. diff values ->', JSON.stringify(await L.lastLog(page)));
  console.log('   INV-2', await L.rowsOf(page, 'INV-2026-0002'));
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
  // g. 同じ値 7 行
  await page.evaluate(() => navigator.clipboard.writeText('C-05\nC-05\nC-05\nC-05\nC-05\nC-05\nC-05'));
  await L.clearLog(page);
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(400);
  console.log('g. same values ->', JSON.stringify(await L.lastLog(page)));
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
  // g2. 1 つの値
  await page.evaluate(() => navigator.clipboard.writeText('C-08'));
  await L.clearLog(page);
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(400);
  console.log('g2. single value ->', JSON.stringify(await L.lastLog(page)));
  console.log('   INV-2', await L.rowsOf(page, 'INV-2026-0002'));
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
  // g3. 3 行(結合より短い)
  await page.evaluate(() => navigator.clipboard.writeText('C-04\nC-04\nC-04'));
  await L.clearLog(page);
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(400);
  console.log('g3. 3 rows onto 7-row merge ->', JSON.stringify(await L.lastLog(page)), await L.state(page));
  console.log('   INV-2', await L.rowsOf(page, 'INV-2026-0002'));
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
