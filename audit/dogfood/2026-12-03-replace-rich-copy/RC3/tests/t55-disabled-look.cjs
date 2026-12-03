const L = require('./lib.cjs');
(async () => {
  const { browser, page } = await L.open('http://localhost:5663/?rows=2000', { dsf: 2 });
  await L.openReplace(page, '(株)', '株式会社');
  await page.locator('.ssg-find-bar button', { hasText: 'すべて置換' }).click();
  await page.waitForTimeout(800);
  const box = await page.locator('.ssg-find-bar').boundingBox();
  await page.screenshot({ path: `${L.SHOTS}/55-disabled-focused.png`, clip: { x: box.x - 10, y: box.y - 10, width: box.width + 20, height: box.height + 20 } });
  console.log(await page.evaluate(() => { const b = document.activeElement; const cs = getComputedStyle(b); return { focus: b.textContent, aria: b.getAttribute('aria-disabled'), opacity: cs.opacity, color: cs.color, cursor: cs.cursor, outline: cs.outlineStyle + ' ' + cs.outlineColor }; }));
  // Enter / Space を押しても何も起きないか
  await page.keyboard.press('Enter'); await page.keyboard.press('Space'); await page.waitForTimeout(300);
  console.log('msg', await page.locator('.ssg-find-bar-message').textContent());
  await browser.close();
})();
