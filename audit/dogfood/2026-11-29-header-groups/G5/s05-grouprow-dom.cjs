const { open } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open();
  await page.focus('.ssg-bar-input');
  await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(300);
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(300);
  const html = await page.evaluate(() => {
    const row = [...document.querySelectorAll('.ssg-body-row')].find((r) => r.getAttribute('aria-rowindex') === '5');
    return [...document.querySelectorAll('.ssg-body-row[aria-rowindex="5"]')].map((r) => r.outerHTML.slice(0, 1500)).join('\n----\n');
  });
  console.log(html);
  console.log('ad', await page.evaluate(() => document.querySelector('.ssg-shell').getAttribute('aria-activedescendant')));
  console.log('ids', await page.evaluate(() => [...document.querySelectorAll('[id$="-active-cell"]')].map((e) => e.outerHTML.slice(0, 200))));
  await browser.close();
})();
