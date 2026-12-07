const { open, field } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open('/orders');
  await field(page, 'orderedAt').locator('input').click();
  await page.keyboard.press('Alt+ArrowDown');
  await page.waitForTimeout(800);
  console.log(await page.evaluate(() => ({ htmlLang: document.documentElement.lang, langs: [...document.querySelectorAll('[lang]')].map((e) => e.tagName + '.' + e.className.toString().slice(0, 30) + '=' + e.getAttribute('lang')), dateInputs: [...document.querySelectorAll('.ssg-filter-popover input[type=date]')].map((i) => i.value), navLang: navigator.language })));
  await browser.close();
})();
