const { launch, shot } = require('./lib.cjs');
const st = (page) => page.evaluate(() => ({
  rowcount: Number(document.querySelector('[role="treegrid"]').getAttribute('aria-rowcount')) - 1,
  dom: [...document.querySelectorAll('.ssg-body-row[data-pane="center"][data-row-key]')].map((e) => `${e.getAttribute('data-row-key')}:${e.getAttribute('aria-expanded')}`).slice(0, 5),
  bar: document.querySelector('.ssg-bar-chip')?.textContent,
  empty: document.querySelector('.ssg-empty, [class*="no-rows"], [class*="empty"]')?.textContent,
}));
(async () => {
  const { browser, page, logs } = await launch({ query: '?initial=off&depth=all' });
  const g = page.getByPlaceholder('グローバルフィルター');
  const ceo = await page.evaluate(() => window.__rows.find((r) => r.title === '社長').id);
  await g.click(); await page.keyboard.type('開発第二部一課'); await page.waitForTimeout(800);
  console.log('a', JSON.stringify(await st(page)));
  await page.locator(`.ssg-body-row[data-row-key="${ceo}"] .ssg-tree-toggle`).click(); await page.waitForTimeout(300);
  console.log('b 社長を閉じた', JSON.stringify(await st(page)));
  await page.keyboard.press('Backspace'); await page.waitForTimeout(800);
  console.log('c Backspace', JSON.stringify(await st(page)), 'フォーカス', await page.evaluate(() => document.activeElement?.className + ' ' + document.activeElement?.tagName + ' ' + document.activeElement?.value));
  await shot(page, 's5e-c');
  await page.keyboard.type('課'); await page.waitForTimeout(800);
  console.log('d 課', JSON.stringify(await st(page)), 'フォーカス', await page.evaluate(() => document.activeElement?.className + ' ' + document.activeElement?.tagName + ' ' + document.activeElement?.value));
  await shot(page, 's5e-d');
  console.log(logs.join('\n'));
  await browser.close();
})();
