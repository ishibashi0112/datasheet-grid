const { open } = require('./lib');
(async () => {
  const { browser, page } = await open();
  await page.locator('[data-ssg-col-key="price"][role="columnheader"]').hover();
  await page.getByRole('button', { name: '単価 の列メニュー' }).click();
  await page.getByRole('menuitem', { name: '列の表示' }).click();
  await page.waitForTimeout(500);
  const html = await page.evaluate(() => { const d = document.querySelector('[role="dialog"]'); const el = [...d.querySelectorAll('*')].find((e) => e.textContent.trim() === '単価'); return el.parentElement.parentElement.outerHTML.slice(0, 1500); });
  console.log(html);
  await browser.close();
})();
