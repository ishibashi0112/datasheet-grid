const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1100, height: 760 }, deviceScaleFactor: 2 });
  await page.goto(`http://127.0.0.1:${process.argv[2] || 5766}/`);
  await page.waitForTimeout(800);
  await page.evaluate(() => window.__grid.setCellValues([
    { rowKey: 's1', columnKey: 'warehouse', value: '東京第一物流センター北倉庫' },
    { rowKey: 's2', columnKey: 'warehouse', value: '大阪南物流センター倉庫' },
    { rowKey: 's3', columnKey: 'warehouse', value: '大阪南物流センター倉庫' },
    { rowKey: 's4', columnKey: 'warehouse', value: '大阪南物流センター倉庫' },
  ]));
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const textX = (k, c) => { const cell = document.querySelector(`.ssg-body-row[data-row-key="${k}"] [data-ssg-col-key="${c}"]`); if (!cell) return { key: k, c, covered: true }; const v = cell.querySelector('.ssg-cell-value'); const range = document.createRange(); range.selectNodeContents(v); const rr = range.getBoundingClientRect(); const cb = cell.getBoundingClientRect(); return { key: k, spanned: cell.classList.contains('ssg-body-cell--spanned'), textLeftFromCell: Math.round((rr.left - cb.left) * 10) / 10, textW: Math.round(rr.width), cellW: Math.round(cb.width) }; };
    return ['s1', 's2', 's4', 's7', 's8'].flatMap((k) => [textX(k, 'warehouse'), textX(k, 'date')]);
  });
  console.log(JSON.stringify(r));
  const b = await page.locator('.ssg-body-row[data-row-key="s1"] [data-ssg-col-key="date"]').first().boundingBox();
  await page.screenshot({ path: 'shots-in/long-text.png', clip: { x: b.x - 5, y: b.y - 40, width: 300, height: 300 } });
  await browser.close();
})();
