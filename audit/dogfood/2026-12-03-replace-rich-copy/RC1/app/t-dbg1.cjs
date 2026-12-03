const h = require('./h.cjs');
(async () => {
  const { browser, page, logs } = await h.open();
  await h.clickCell(page, 'SO-26-00002', 'customer');
  await page.keyboard.press('Control+h');
  await page.keyboard.type('(株)');
  await page.waitForTimeout(600);
  const st = async (label) => console.log(label, await page.evaluate(() => ({ q: document.querySelector('input[aria-label="検索文字列"]').value, r: document.querySelector('input[aria-label="置換後の文字"]')?.value, count: document.querySelector('.ssg-find-bar-count')?.textContent, focus: document.activeElement?.getAttribute('aria-label') || document.activeElement?.className })));
  await st('typed');
  for (let i = 0; i < 6; i++) { await page.keyboard.press('Tab'); await st('Tab' + (i+1)); }
  await browser.close();
})();
