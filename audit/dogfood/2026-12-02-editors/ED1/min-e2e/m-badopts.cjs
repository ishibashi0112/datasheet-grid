const { openMin, cell, val } = require('./minlib.cjs');
(async () => {
  const { browser, page, logs } = await openMin('cand', 'badopts');
  await page.click(cell(1, 'a')); await page.keyboard.type('12/5'); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
  console.log('a (defaultTime 9:00) "12/5" ->', JSON.stringify(await val(page, 1, 'a')));
  await page.click(cell(1, 'd')); await page.keyboard.type('12/5'); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
  console.log('d (defaultTime 9時) "12/5" ->', JSON.stringify(await val(page, 1, 'd')));
  await page.click(cell(1, 'b')); await page.keyboard.press('F2'); await page.keyboard.press('ArrowUp'); await page.waitForTimeout(100);
  console.log('b step0 ArrowUp ->', await page.evaluate(() => document.querySelector('.ssg-cell-editor input')?.value));
  await page.keyboard.press('Escape');
  await page.click(cell(1, 'c')); await page.keyboard.press('F2'); await page.waitForTimeout(300);
  console.log('c step1000 list options ->', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[role="option"]')].map((o) => o.textContent))));
  await page.keyboard.press('ArrowUp'); await page.waitForTimeout(100);
  console.log('c ArrowUp ->', await page.evaluate(() => document.querySelector('.ssg-cell-editor input')?.value));
  await page.keyboard.press('Escape');
  console.log(logs.filter((l) => !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
