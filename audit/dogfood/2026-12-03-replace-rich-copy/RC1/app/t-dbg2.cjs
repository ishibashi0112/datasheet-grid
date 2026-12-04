const h = require('./h.cjs');
(async () => {
  const { browser, page, logs } = await h.open();
  await h.clickCell(page, 'SO-26-00002', 'customer');
  await page.keyboard.press('Control+h');
  await page.keyboard.type('(株)');
  await page.waitForTimeout(600);
  const st = async (label) => console.log(label, await page.evaluate(() => ({ q: document.querySelector('input[aria-label="検索文字列"]')?.value, bar: !!document.querySelector('.ssg-find-bar'), count: document.querySelector('.ssg-find-bar-count')?.textContent, focus: document.activeElement?.getAttribute('aria-label') || document.activeElement?.className, act: (() => { const a = document.querySelector('[aria-selected="true"]'); return a ? a.closest('[data-row-key]').dataset.rowKey + ':' + a.dataset.ssgColKey : null; })() })));
  await page.keyboard.press('Tab'); await st('Tab');
  await page.keyboard.type('株'); await page.waitForTimeout(300); await st('type 株 on ↑');
  await page.keyboard.press('Enter'); await page.waitForTimeout(300); await st('Enter on ↑');
  await page.keyboard.press('Enter'); await page.waitForTimeout(300); await st('Enter on ↑ 2');
  console.log(logs);
  await browser.close();
})();
