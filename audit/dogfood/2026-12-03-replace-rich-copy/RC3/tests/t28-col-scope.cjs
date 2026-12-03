// 列見出しで列を選んで「選んだ範囲だけ」→ すべて置換(10 万行)
const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open('http://localhost:5663/');
  await page.locator('[role=columnheader][data-ssg-col-key="maker"] .ssg-header-label').click();
  await page.waitForTimeout(300);
  console.log('selection', await page.evaluate(() => document.querySelector('.ssg-bar--bottom')?.textContent.match(/範囲 \S+/)?.[0]));
  await page.keyboard.press('Control+h');
  await page.locator('.ssg-find-bar label', { hasText: '選んだ範囲だけ' }).click();
  await page.locator('.ssg-find-bar input[aria-label="検索文字列"]').click();
  await page.keyboard.type('田中工業'); await page.waitForTimeout(1500);
  console.log('count', await page.locator('.ssg-find-bar-count').textContent());
  await page.locator('.ssg-find-bar input[aria-label="置換後の文字"]').click();
  await page.keyboard.type('田中工業本社');
  const r = await L.clickReplaceAll(page);
  await page.waitForTimeout(800);
  const res = await page.evaluate(() => { const rows = window.__rc3.rows(); return { maker: rows.filter((r) => r.maker.includes('田中工業本社')).length, desc: rows.filter((r) => r.description.includes('田中工業本社')).length }; });
  console.log(r, res, 'count after', await page.locator('.ssg-find-bar-count').textContent(), 'checked', await page.locator('.ssg-find-bar input[type=checkbox]').isChecked());
  await L.shot(page, '28-col-scope');
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
