// 切り取りの元を、別のページの同じ位置の行と取り違えるか(同じ文字の行があるとき)
const { chromium } = require('playwright');
const url = process.argv[2] || 'http://localhost:5681/min.html?pg=1';
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 900, height: 700 } });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://localhost:5681' });
  const page = await ctx.newPage();
  const logs = []; page.on('console', (m) => { if (m.type() !== 'debug') logs.push(m.type() + ' ' + m.text()); });
  await page.goto(url);
  await page.waitForSelector('[data-row-key="R001"]');
  const names = () => page.evaluate(() => ['R006', 'R007', 'R011', 'R012', 'R211', 'R212'].map((k) => `${k}=${window.getRows().find((r) => r.id === k).name}`).join(' '));
  // 1 ページ目の R011 / R012 の名前を「山田」「佐藤」に、5 ページ目の R211 / R212 も「山田」「佐藤」にする(同じ名前の行はよくある)
  await page.evaluate(() => { const g = window.grid.current; g.selectCell(10, 1); g.focus(); });
  for (const t of ['山田', '佐藤']) { await page.keyboard.press('F2'); await page.keyboard.press('Control+a'); await page.keyboard.insertText(t); await page.keyboard.press('Enter'); }
  await page.evaluate(() => { const g = window.grid.current; g.selectCell(210, 1, { scrollIntoView: true }); g.focus(); });
  await page.waitForTimeout(200);
  for (const t of ['山田', '佐藤']) { await page.keyboard.press('F2'); await page.keyboard.press('Control+a'); await page.keyboard.insertText(t); await page.keyboard.press('Enter'); }
  console.log('setup  ', await names());
  // 5 ページ目の R211:R212 の名前を切り取り
  await page.evaluate(() => { const g = window.grid.current; g.selectRange({ start: { row: 210, col: 1 }, end: { row: 211, col: 1 } }, { scrollIntoView: true }); g.focus(); });
  await page.waitForTimeout(200);
  await page.keyboard.press('Control+x'); await page.waitForTimeout(150);
  console.log('cut page', await page.evaluate(() => window.grid.current.getPageInfo?.()?.page), 'clip', JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())));
  // 1 ページ目の R006 に貼る
  await page.evaluate(() => { const g = window.grid.current; g.selectCell(5, 1, { scrollIntoView: true }); g.focus(); });
  await page.waitForTimeout(300);
  await page.keyboard.press('Control+v'); await page.waitForTimeout(300);
  console.log('after  ', await names());
  console.log(logs.filter((l) => !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
