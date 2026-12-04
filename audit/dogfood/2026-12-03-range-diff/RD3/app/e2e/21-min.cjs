const { chromium } = require('playwright');
const { shot, sleep } = require('./lib.cjs');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 600, height: 420 }, deviceScaleFactor: 2 });
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto('http://localhost:5673/min.html?' + (process.env.Q || ''));
  await page.waitForSelector('.ssg-body-row');
  await sleep(1200);
  await shot(page, '21-min' + (process.env.Q ? '-' + process.env.Q.replace(/[^a-z]/g, '') : ''));
  const removed = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row--removed [data-ssg-col-key]')].map((c) => c.getAttribute('data-ssg-col-key') + ': ' + c.innerHTML.slice(0, 160)));
  console.log(removed.join('\n'));
  // 右クリック: 削除の行 / 変更のセル / ふつうのセル
  for (const [k, col] of [['2', 'name'], ['4', 'price'], ['1', 'name']]) {
    await page.locator(`.ssg-body-row[data-row-key="${k}"] [data-ssg-col-key="${col}"]`).click({ button: 'right' });
    await sleep(300);
    const items = await page.evaluate(() => [...document.querySelectorAll('[role="menuitem"]')].map((m) => m.textContent));
    console.log('right-click row', k, col, '->', JSON.stringify(items));
    await page.keyboard.press('Escape'); await sleep(150);
  }
  console.log('getContextMenuItems calls', JSON.stringify(await page.evaluate(() => window.__calls)));
  // 削除の行の上で onCellClick 相当 / ダブルクリックで何も起きないか
  await page.locator('.ssg-body-row[data-row-key="2"] [data-ssg-col-key="name"]').dblclick();
  await sleep(300);
  console.log('editor after dblclick on removed row?', await page.evaluate(() => !!document.querySelector('.ssg-root input, .ssg-root textarea')));
  console.log(logs.filter((l) => !/DevTools/.test(l)).join('\n'));
  await browser.close();
})();
