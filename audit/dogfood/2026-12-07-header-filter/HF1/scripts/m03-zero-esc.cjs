const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:5771/';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(BASE + 'min.html'); await page.waitForFunction(() => window.__grid); await page.waitForTimeout(300);
  const focus = () => page.evaluate(() => { const a = document.activeElement; return a.tagName + ':' + (a.getAttribute('aria-label') || a.className); });
  // ページの入力欄から Tab でグリッドへ入り、1 行目で ↑ → 欄で zzz + Enter → Esc
  const c = await page.evaluate(() => { const e = [...document.querySelectorAll('[role="gridcell"]')].find(e => e.textContent.startsWith('ボルト 1')); const b = e.getBoundingClientRect(); return { x: b.x + 10, y: b.y + 10 }; });
  await page.mouse.click(c.x, c.y);
  await page.keyboard.press('ArrowUp'); await page.waitForTimeout(150);
  console.log('↑ from row 1:', await focus());
  await page.keyboard.type('zzz'); await page.keyboard.press('Enter'); await page.waitForTimeout(600);
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  console.log('Esc (0 rows):', await focus(), JSON.stringify(await page.evaluate(() => window.__grid.getActiveCell())));
  await page.keyboard.press('ArrowUp'); await page.waitForTimeout(200);
  console.log('↑:', await focus());
  await page.keyboard.press('Shift+Tab'); await page.waitForTimeout(150);
  await page.keyboard.press('Tab'); await page.waitForTimeout(150);
  await page.keyboard.press('ArrowUp'); await page.waitForTimeout(150);
  console.log('Shift+Tab → Tab → ↑:', await focus());
  await browser.close();
})();
