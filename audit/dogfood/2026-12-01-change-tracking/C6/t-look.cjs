// 印の見た目(Tailwind v4 + style.layer.css)。DSF 2。行番号の点・下部バー・ツールチップ・右クリック・入力エラーとの重なり
const L = require('./lib.cjs');
const { launch, cell } = L;
const dark = process.argv[2] === '1';
const css = process.argv[3] || '';
(async () => {
  const { browser, page, logs } = await launch(`http://localhost:5626/?track=1&n=20000${dark ? '&dark=1' : ''}`, { dsf: 2, width: 1300, height: 700 });
  const s = dark ? '-dark' : '';
  await cell(page, 1000001, 'staff').dblclick(); await page.keyboard.press('Control+a'); await page.keyboard.type('西村 京子'); await page.keyboard.press('Enter');
  await cell(page, 1000002, 'qty').click(); await page.keyboard.type('-3'); await page.keyboard.press('Enter'); // min 0 → 入力エラー
  await cell(page, 1000003, 'rating').scrollIntoViewIfNeeded().catch(() => {});
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__c6.grid.setScrollPosition({ left: 0 }));
  await page.waitForTimeout(300);
  await cell(page, 1000002, 'qty').hover();
  await page.waitForTimeout(900);
  await page.screenshot({ path: `shots/look${s}-tooltip.png`, clip: { x: 0, y: 140, width: 1100, height: 200 } });
  console.log('tooltip', JSON.stringify(await page.locator('.ssg-tooltip').allTextContents()), await cell(page, 1000002, 'qty').getAttribute('aria-description'));
  // 下部バー
  await page.mouse.move(5, 5);
  const bar = await page.locator('.ssg-bar-chip--unsaved').boundingBox();
  await page.screenshot({ path: `shots/look${s}-bar.png`, clip: { x: 0, y: bar.y - 10, width: 1300, height: bar.height + 20 } });
  // 右クリック
  await cell(page, 1000001, 'staff').click({ button: 'right' });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `shots/look${s}-menu.png`, clip: { x: 0, y: 140, width: 900, height: 300 } });
  const menuCs = await page.evaluate(() => { const m = document.querySelector('.ssg-menu-panel'); const cs = getComputedStyle(m); return { font: cs.fontSize, family: cs.fontFamily.slice(0, 40), bg: cs.backgroundColor, items: [...m.querySelectorAll('[role="menuitem"]')].map((e) => e.textContent) }; });
  console.log('menu', JSON.stringify(menuCs));
  await page.keyboard.press('Escape');
  // 行番号の点と三角(拡大)
  const rh = await page.locator('.ssg-row-header-cell--unsaved').first().boundingBox();
  await page.screenshot({ path: `shots/look${s}-rowheader.png`, clip: { x: rh.x - 4, y: rh.y - 4, width: 420, height: rh.height * 3 } });
  const pre = await page.evaluate(() => { const m = document.querySelector('.ssg-unsaved-mark'); const cs = getComputedStyle(m); const rh = document.querySelector('.ssg-row-header-cell--unsaved'); const b = getComputedStyle(rh, '::before'); return { markBox: cs.boxSizing, markBorder: cs.borderTopWidth + '/' + cs.borderLeftWidth + ' ' + cs.borderStyle, w: cs.width, h: cs.height, dot: { w: b.width, h: b.height, bg: b.backgroundColor, radius: b.borderRadius, left: b.left, top: b.top } }; });
  console.log('styles', JSON.stringify(pre));
  console.log(logs.join('\n'));
  await browser.close();
})();
