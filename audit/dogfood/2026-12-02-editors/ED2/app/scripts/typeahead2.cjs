const { open, cell, row } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/');
  const log = (...a) => console.log(...a);
  const hl = () => page.evaluate(() => document.querySelector('.ssg-select-editor-option--highlighted')?.textContent);
  for (const [id, gap] of [[6, 300], [7, 600], [9, 800], [10, 1200]]) {
    await (await cell(page, id, 'tags')).click();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(100);
    await page.keyboard.press('Home');
    await page.keyboard.press('c'); await page.waitForTimeout(100);
    await page.keyboard.press('Space');
    await page.waitForTimeout(gap);
    await page.keyboard.press('u'); await page.waitForTimeout(100);
    log('gap', gap, 'ms after Space -> hl', await hl());
    await page.keyboard.press('Escape');
  }
  // without Space: c then wait then u
  await (await cell(page, 11, 'tags')).click();
  await page.keyboard.press('Enter');
  await page.keyboard.press('c'); await page.waitForTimeout(300); await page.keyboard.press('u'); await page.waitForTimeout(100);
  log('c,u (300ms) without Space -> hl', await hl());
  await page.keyboard.press('Escape');
  // single select category typeahead for comparison: 'm' then 's'
  await (await cell(page, 11, 'category')).click();
  await page.keyboard.press('Enter');
  await page.keyboard.press('s'); await page.waitForTimeout(300); await page.keyboard.press('o'); await page.waitForTimeout(100);
  log('category s,o (300ms) -> hl', await hl());
  await page.keyboard.press('Escape');
  console.log(logs.join('\n'));
  await browser.close();
})();
