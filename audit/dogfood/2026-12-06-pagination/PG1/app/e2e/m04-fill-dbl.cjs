// フィルハンドルのダブルクリック(隣の列に合わせて下へ)
const { chromium } = require('playwright');
const url = process.argv[2];
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  const logs = []; page.on('console', (m) => { if (m.type() !== 'debug') logs.push(m.type() + ' ' + m.text()); });
  await page.goto(url);
  await page.waitForSelector('[data-row-key="R001"]');
  const startRow = Number(process.argv[3] || 10);
  const key = `R${String(startRow + 1).padStart(3, '0')}`;
  await page.evaluate((r) => { window.grid.current.selectCell(r, 3, { scrollIntoView: true }); window.grid.current.focus(); }, startRow);
  await page.waitForTimeout(200);
  await page.keyboard.type('X'); await page.keyboard.press('Enter');
  await page.evaluate((r) => { window.grid.current.selectCell(r, 3, { scrollIntoView: true }); }, startRow);
  await page.waitForTimeout(200);
  const fh = await page.evaluate(() => { const e = document.querySelector('.ssg-fill-handle'); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await page.mouse.dblclick(fh.x, fh.y);
  await page.waitForTimeout(400);
  const filled = await page.evaluate(() => window.getRows().filter((r) => r.memo === 'X').map((r) => r.id));
  console.log(url, 'filled', filled.length, filled[0], filled[filled.length - 1], JSON.stringify(await page.evaluate(() => window.grid.current.getPageInfo?.())));
  console.log(logs.filter((l) => !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
