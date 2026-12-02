const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1500, height: 820 } });
  await page.goto('http://localhost:5656/#v2-orders');
  await page.waitForSelector('.ssg-body-cell');
  const bars = await page.evaluate(() => [...document.querySelectorAll('[class*="bar"]')].map((e) => e.className).slice(0, 20));
  console.log(bars);
  await page.locator('.ssg-body-row[data-pane="center"][data-row-key="1"] [data-ssg-col-key="tags"]').click();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  const r = await page.evaluate(() => {
    const cb = document.querySelector('[role="combobox"]');
    const ad = cb.getAttribute('aria-activedescendant');
    return { ad, exists: !!document.getElementById(ad), cbTag: cb.tagName, cbHtml: cb.outerHTML.slice(0, 400), optionIds: [...document.querySelectorAll('[role="option"]')].map((o) => o.id) };
  });
  console.log(r);
  await page.keyboard.press('ArrowDown');
  const r2 = await page.evaluate(() => { const cb = document.querySelector('[role="combobox"]'); const ad = cb.getAttribute('aria-activedescendant'); return { ad, exists: !!document.getElementById(ad) }; });
  console.log(r2);
  await browser.close();
})();
