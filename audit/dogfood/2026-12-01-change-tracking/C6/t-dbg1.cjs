const { launch, checkMarks, cell, mod } = require('./lib.cjs');
(async () => {
  const url = process.argv[2] || 'http://localhost:5626/';
  const { browser, page, logs } = await launch(url);
  const box = await page.locator('[role="grid"]').boundingBox();
  await page.mouse.move(box.x + 600, box.y + 300);
  for (let i = 0; i < 30; i++) { await page.mouse.wheel(0, 120); await page.waitForTimeout(16); }
  await page.waitForTimeout(300);
  const someKey = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].map(r => r.getAttribute('data-row-key'))[8]);
  const c = cell(page, someKey, 'note');
  console.log('box before', await c.boundingBox());
  await c.dblclick();
  await page.waitForTimeout(300);
  console.log('editor?', await page.evaluate(() => { const a = document.activeElement; return a.tagName + ' ' + a.className + ' ' + (a.closest('[data-row-key]')?.getAttribute('data-row-key')); }));
  console.log('active', await page.evaluate(() => document.querySelector('.ssg-body-bar, .ssg-bottom-bar')?.textContent));
  await page.keyboard.type('要確認');
  await page.waitForTimeout(100);
  console.log('input value', await page.evaluate(() => document.activeElement.value));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log(await page.evaluate((k) => document.querySelector(`.ssg-body-row[data-row-key="${k}"] [data-ssg-col-key="note"]`)?.textContent, someKey));
  console.log(JSON.stringify(await checkMarks(page)));
  console.log(logs.join('\n'));
  await browser.close();
})();
