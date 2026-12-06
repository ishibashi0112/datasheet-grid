// 切り取り(Ctrl+X)した範囲を離れた所(別のページ)へ貼る
const { chromium } = require('playwright');
const url = process.argv[2];
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 900, height: 700 } });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://localhost:5681' });
  const page = await ctx.newPage();
  const logs = []; page.on('console', (m) => { if (m.type() !== 'debug') logs.push(m.type() + ' ' + m.text()); });
  await page.goto(url);
  await page.waitForSelector('[data-row-key="R001"]');
  const pg = await page.evaluate(() => !!window.grid.current.getPageInfo?.());
  await page.evaluate(() => { const g = window.grid.current; g.selectRange({ start: { row: 210, col: 1 }, end: { row: 211, col: 1 } }, { scrollIntoView: true }); g.focus(); });
  await page.waitForTimeout(300);
  console.log('sel', JSON.stringify(await page.evaluate(() => window.grid.current.getSelection()?.range)), 'page', await page.evaluate(() => window.grid.current.getPageInfo?.()?.page));
  await page.keyboard.press('Control+x'); await page.waitForTimeout(150);
  console.log('clip', JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())));
  await page.evaluate(() => { const g = window.grid.current; g.selectCell(5, 1, { scrollIntoView: true }); g.focus(); });
  await page.waitForTimeout(300);
  console.log('now page', await page.evaluate(() => window.grid.current.getPageInfo?.()?.page), 'ants', await page.evaluate(() => [...document.querySelectorAll('[class*="copy-range"]')].map((e) => { const r = e.getBoundingClientRect(); return `${e.className}@${Math.round(r.y)}h${Math.round(r.height)}`; }).join(';')));
  await page.screenshot({ path: __dirname + `/../../shots/m07-before-paste-${pg ? 'pg' : 'nopg'}.png` });
  await page.keyboard.press('Control+v'); await page.waitForTimeout(300);
  console.log(url, '→ dest R006/R007:', await page.evaluate(() => [5, 6].map((i) => window.getRows()[i].name).join(',')), ' source R211/R212:', await page.evaluate(() => [210, 211].map((i) => JSON.stringify(window.getRows()[i].name)).join(',')));
  console.log(logs.filter((l) => !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
