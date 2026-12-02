const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  const p = (...a) => console.log(...a);
  const row = (k) => page.evaluate((k) => { const r = window.__app.rows().find((x) => x.id === k); return r.dueDate; }, k);
  const bar = () => page.evaluate(() => document.querySelector('.ssg-bar--bottom')?.innerText.replace(/\s+/g, ' '));
  // shift+arrow の範囲
  await L.clickCell(page, 'o-50', 'dueDate');
  await page.keyboard.press('Shift+ArrowDown'); await page.keyboard.press('Shift+ArrowDown');
  p('bar', await bar());
  p('before', await row('o-50'), await row('o-51'), await row('o-52'));
  await page.keyboard.press('Control+;'); await page.waitForTimeout(300);
  p('after range Ctrl+;', await row('o-50'), await row('o-51'), await row('o-52'));
  // 1 セル
  await L.clickCell(page, 'o-55', 'dueDate');
  p('before 1', await row('o-55'));
  await page.keyboard.press('Control+;'); await page.waitForTimeout(300);
  p('after 1 cell Ctrl+;', await row('o-55'));
  // Playwright の Control+Semicolon 表記
  await L.clickCell(page, 'o-60', 'dueDate');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Control+Semicolon'); await page.waitForTimeout(300);
  p('after range Control+Semicolon', await row('o-60'), await row('o-61'));
  // 2 列の範囲(納期と状態)
  await L.clickCell(page, 'o-70', 'dueDate');
  await page.keyboard.press('Shift+ArrowDown'); await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Control+;'); await page.waitForTimeout(300);
  p('after 2-col range', await row('o-70'), await row('o-71'));
  // keydown の key / code を見る
  await page.evaluate(() => { window.__keys = []; window.addEventListener('keydown', (e) => window.__keys.push([e.key, e.code, e.ctrlKey, e.shiftKey, e.defaultPrevented].join(',')), true); });
  await L.clickCell(page, 'o-80', 'dueDate'); await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Control+;');
  p('keys', await page.evaluate(() => window.__keys));
  await browser.close();
})();
