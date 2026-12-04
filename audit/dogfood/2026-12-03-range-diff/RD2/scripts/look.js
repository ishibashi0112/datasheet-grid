// 削除の行・変更のセル・追加の行・前の値・名札の見た目(拡大)
const { open, shot } = require('./common');
(async () => {
  const { browser, page, logs } = await open('/', { deviceScaleFactor: 2 });
  await page.click('[data-testid=showOriginal]');
  const next = page.locator('.ssg-bar-diff-nav-btn').nth(1);
  for (let i = 0; i < 8; i++) { await next.click(); await page.waitForTimeout(50); }
  await page.waitForTimeout(400);
  await page.screenshot({ path: '../shots/look-removed.png', clip: { x: 88, y: 190, width: 1104, height: 520 } });
  // 削除の行の DOM
  console.log(await page.evaluate(() => {
    const r = document.querySelector('.ssg-body-row--removed');
    return r ? r.outerHTML.slice(0, 1200) : 'none';
  }));
  // 変更のセルにポインタを乗せてツールチップ
  const cell = page.locator('[data-row-key="SKU-0056"] [data-ssg-col-key="qty"]').first();
  await cell.hover();
  await page.waitForTimeout(900);
  console.log('tooltip:', await page.evaluate(() => [...document.querySelectorAll('[role=tooltip], .ssg-tooltip')].map((e) => e.textContent).join(' | ')));
  console.log('aria-description:', await cell.getAttribute('aria-description'));
  await page.screenshot({ path: '../shots/look-tooltip.png', clip: { x: 88, y: 190, width: 1104, height: 520 } });
  // 追加の行
  console.log(await page.evaluate(() => {
    const r = document.querySelector('.ssg-body-row--added');
    return r ? r.outerHTML.slice(0, 500) : 'no added row in view';
  }));
  console.log(logs.join('\n'));
  await browser.close();
})();
