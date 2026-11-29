// 最小再現: D〜E の列のセルを選んで、左のグループを閉じる(または左の列を隠す)と選択がずれるか
// 使い方: node m03-shift.cjs <url> <close|hide>
const { open, box } = require('./lib.cjs');
const url = process.argv[2] || 'http://127.0.0.1:5605/min.html?case=shift';
const mode = process.argv[3] || 'close';
(async () => {
  const { browser, page, logs } = await open({ url, viewport: { width: 1000, height: 600 } });
  const sel = () =>
    page.evaluate(() => [...new Set([...document.querySelectorAll('.ssg-body-cell[aria-selected="true"]')].map((c) => c.dataset.ssgColKey))].join(','));
  const d = await box(page, '.ssg-body-row[aria-rowindex] .ssg-body-cell[data-ssg-col-key="d"]');
  const e = await box(page, '.ssg-body-row[aria-rowindex] .ssg-body-cell[data-ssg-col-key="e"]');
  await page.mouse.click(d.x + 10, d.y + 10);
  await page.keyboard.down('Shift');
  await page.mouse.click(e.x + 10, e.y + 80);
  await page.keyboard.up('Shift');
  await page.waitForTimeout(300);
  console.log(mode, 'selected before:', await sel());
  if (mode === 'close') await page.evaluate(() => window.grid.current.setColumnGroupOpen('g1', false));
  else await page.evaluate(() => window.hideLeft());
  await page.waitForTimeout(500);
  console.log(mode, 'selected after :', await sel(), '| active', await page.evaluate(() => JSON.stringify(window.grid.current.getActiveCell())));
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
