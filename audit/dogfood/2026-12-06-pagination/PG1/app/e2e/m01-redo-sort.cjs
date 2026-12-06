// 並べ替え中に値を変えて行が動いた後の 元に戻す / やり直す のアクティブセル
const { chromium } = require('playwright');
const url = process.argv[2];
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  const logs = []; page.on('console', (m) => { if (m.type() !== 'debug') logs.push(m.type() + ' ' + m.text()); }); page.on('pageerror', (e) => logs.push('pageerror ' + e.message));
  await page.goto(url);
  await page.waitForSelector('[data-row-key="R001"]');
  await page.evaluate(() => window.grid.current.applyState({ sort: [{ columnKey: 'qty', direction: 'asc' }] }));
  await page.waitForTimeout(200);
  const S = () => page.evaluate(() => { const g = window.grid.current; const s = g.getSelection(); const r = s?.range?.start?.row; return { sel: r, keyAtSel: r != null ? g.getRowKey(r) : null, page: g.getPageInfo?.()?.page ?? '-', idxR061: g.getViewRowIndex('R061'), visible: !!document.querySelector('[data-row-key="R061"]') && (() => { const e = document.querySelector('[data-row-key="R061"] [data-ssg-col-key="qty"]'); if (!e) return false; const b = e.getBoundingClientRect(); const el = document.elementFromPoint(b.x + 5, b.y + 5); return !!el?.closest('[data-row-key="R061"]'); })() }; });
  await page.evaluate(() => { const g = window.grid.current; g.selectCell(60, 2, { scrollIntoView: true }); g.focus(); });
  await page.waitForTimeout(300);
  console.log('start', JSON.stringify(await S()));
  await page.keyboard.type('9999'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  console.log('edit ', JSON.stringify(await S()));
  await page.keyboard.press('Control+z'); await page.waitForTimeout(400);
  console.log('undo ', JSON.stringify(await S()));
  await page.keyboard.press('Control+y'); await page.waitForTimeout(400);
  console.log('redo ', JSON.stringify(await S()));
  console.log(logs.filter((l) => !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
