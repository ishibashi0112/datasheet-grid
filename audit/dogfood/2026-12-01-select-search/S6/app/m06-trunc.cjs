const { open, shot } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open('http://localhost:5616/mini/?case=trunc', { viewport: { width: 700, height: 420 } });
  await page.addStyleTag({ content: 'body{font-family:sans-serif}' });
  const cell = page.locator(`.ssg-body-row[data-pane=center][data-row-key="1"] [data-ssg-col-key="b"]`).first();
  await cell.click();
  await page.keyboard.type('m1');
  await page.waitForTimeout(300);
  const info = await page.evaluate(() => [...document.querySelectorAll('[role=option]')].map(o => ({ text: o.textContent, title: o.getAttribute('title'), labelW: Math.round(o.querySelector('.ssg-select-editor-option-label').getBoundingClientRect().width), labelScroll: o.querySelector('.ssg-select-editor-option-label').scrollWidth })));
  console.log(JSON.stringify(info), await shot(page, 'm06-trunc'));
  await page.locator('[role=option]').nth(1).hover();
  await page.waitForTimeout(800);
  console.log(await shot(page, 'm06-trunc-hover'), await page.evaluate(() => document.querySelector('.ssg-tooltip')?.textContent ?? null));
  await browser.close();
})();
