// 固定列をまたぐ「選んだ範囲だけ」と横スクロール
const L = require('./lib.cjs');
(async () => {
  const { browser, page } = await L.open('http://localhost:5663/?rows=2000', { viewport: { width: 900, height: 600 } });
  await page.locator('[data-row-key="2"] [data-ssg-col-key="code"]').first().click();
  await page.evaluate(() => window.__rc3.handle().selectRange({ start: { row: 1, col: 0 }, end: { row: 8, col: 4 } }));
  await page.keyboard.press('Control+h');
  await page.locator('.ssg-find-bar label', { hasText: '選んだ範囲だけ' }).click();
  await page.locator('.ssg-find-bar input[aria-label="検索文字列"]').click();
  await page.keyboard.type('P-00000'); await page.waitForTimeout(400);
  console.log('count', await page.locator('.ssg-find-bar-count').textContent());
  await L.shot(page, '40-scope-pinned-0');
  // 横にスクロール
  await page.mouse.move(500, 300);
  await page.mouse.wheel(250, 0); await page.waitForTimeout(400);
  await L.shot(page, '40-scope-pinned-scrolled');
  const ov = await page.evaluate(() => [...document.querySelectorAll('.ssg-find-scope-overlay')].map((o) => { const r = o.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height), o.closest('[data-pane]')?.getAttribute('data-pane')]; }));
  console.log('overlays', JSON.stringify(ov));
  await browser.close();
})();
