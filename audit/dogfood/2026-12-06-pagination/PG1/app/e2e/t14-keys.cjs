const { open, waitLoaded, visibleCell, SHOTS } = require('./lib.cjs');
const S = (page) => page.evaluate(() => { const g = window.__pg1.grid.current; const s = g.getSelection(); return { start: s?.range?.start, end: s?.range?.end, page: g.getPageInfo().page }; });
(async () => {
  const { browser, page, logs } = await open();
  await page.goto('http://localhost:5681/?page=3&size=50');
  await waitLoaded(page);
  console.log('memo 146-148', JSON.stringify(await page.evaluate(() => window.__pg1.getRows().slice(145, 148).map((r) => r.memo))));
  const b = await visibleCell(page, 'JO-00110', 'qty');
  await page.mouse.click(b.x, b.y);
  await page.keyboard.press('Control+End'); console.log('Ctrl+End', JSON.stringify(await S(page)));
  await page.keyboard.press('ArrowDown'); console.log('ArrowDown at page end', JSON.stringify(await S(page)));
  await page.keyboard.press('PageDown'); console.log('PageDown at page end', JSON.stringify(await S(page)));
  await page.keyboard.press('Control+Home'); console.log('Ctrl+Home', JSON.stringify(await S(page)));
  await page.keyboard.press('ArrowUp'); console.log('ArrowUp at page top', JSON.stringify(await S(page)));
  await page.keyboard.press('Shift+Control+End'); console.log('Shift+Ctrl+End', JSON.stringify(await S(page)));
  await page.keyboard.press('Control+c'); await page.waitForTimeout(150);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  const lines = clip.split('\n');
  console.log('copy lines', lines.length, '|', lines[0].slice(0, 40), '|', lines[lines.length - 1].slice(0, 40));
  // フィルター後の合計行
  await page.getByPlaceholder('グローバルフィルター').fill('坂本');
  await page.waitForTimeout(700);
  const tot = await page.evaluate(() => { const rows = window.__pg1.getRows().filter((r) => Object.values(r).some((v) => String(v).includes('坂本'))); return { n: rows.length, sum: rows.reduce((s, r) => s + (r.qty ?? 0), 0), cell: document.querySelector('.ssg-total-cell[data-ssg-col-key="qty"]')?.textContent, info: window.__pg1.grid.current.getPageInfo() }; });
  console.log('filtered total', JSON.stringify(tot));
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
