const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 800, height: 500 } })).newPage();
  await page.goto('http://localhost:5764/min.html?s=revert');
  await page.waitForTimeout(800);
  const box = (key, col) => page.evaluate(({ key, col }) => { const el = document.querySelector(`[data-row-key="${key}"] [data-ssg-col-key="${col}"]`); const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }, { key, col });
  let a = await box('4', 'name');
  await page.mouse.click(a.x + 10, a.y + 10);
  let b = await box('6', 'name');
  await page.mouse.click(b.x + 10, b.y + 10, { button: 'right' });
  await page.waitForTimeout(300);
  console.log('right-click on other plain cell -> active', await page.evaluate(() => window.__min.grid().getActiveCell()));
  await page.keyboard.press('Escape');
  // 選択範囲の変更を取り消す(結合)
  let m = await box('1', 'dept');
  await page.mouse.dblclick(m.x + 20, m.y + 10);
  await page.keyboard.press('Control+a'); await page.keyboard.type('総務'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  m = await box('1', 'dept');
  await page.mouse.click(m.x + 20, m.y + 50);
  await page.mouse.click(m.x + 20, m.y + 50, { button: 'right' });
  await page.waitForTimeout(300);
  await page.getByRole('menuitem', { name: '選択範囲の変更を取り消す' }).click();
  await page.waitForTimeout(300);
  console.log('after 選択範囲の変更を取り消す', await page.evaluate(() => window.__min.rows().map((r) => `${r.id}:${r.dept}`).join(' ')));
  await browser.close();
})();
