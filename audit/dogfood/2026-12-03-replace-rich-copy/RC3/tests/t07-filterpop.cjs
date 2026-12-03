const { open, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('http://localhost:5663/?rows=2000');
  await page.locator('[role=columnheader][data-ssg-col-key="category"]').hover();
  await page.locator('[aria-label="分類 の列メニュー"]').click();
  await page.getByRole('menuitem', { name: 'フィルター…' }).click();
  await page.waitForTimeout(800);
  await shot(page, '07-filterpop');
  const html = await page.evaluate(() => { const d = document.querySelector('.ssg-filter-popover, [role=dialog]'); return d ? [...d.querySelectorAll('input,button,label')].map((e) => `${e.tagName} ${e.getAttribute('type') ?? ''} ${e.getAttribute('aria-label') ?? ''} ${e.textContent.trim().slice(0, 30)}`).join('\n') : document.body.innerHTML.slice(-3000); });
  console.log(html);
  await browser.close();
})();
