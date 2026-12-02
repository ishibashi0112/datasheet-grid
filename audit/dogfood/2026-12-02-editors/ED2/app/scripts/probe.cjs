const { open, cell, row, editorInfo } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/', { dsf: 2 });
  // date calendar
  await (await cell(page, 1, 'date')).click();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  console.log('date editor', JSON.stringify(await editorInfo(page)));
  const pop = page.locator('[role="dialog"]').first();
  console.log('dialog aria-label', await pop.getAttribute('aria-label'));
  console.log((await pop.evaluate((el) => el.outerHTML)).slice(0, 3000));
  await page.screenshot({ path: 'shots/cal-date.png', clip: { x: 0, y: 100, width: 600, height: 500 } });
  await page.keyboard.press('Escape');
  // time
  await (await cell(page, 1, 'time')).click();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('time editor', JSON.stringify(await editorInfo(page)));
  await page.keyboard.press('Escape');
  // datetime
  await (await cell(page, 1, 'approvedAt')).click();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  console.log('datetime editor', JSON.stringify(await editorInfo(page)));
  await page.screenshot({ path: 'shots/cal-datetime.png' });
  await page.keyboard.press('Escape');
  // multi
  await (await cell(page, 1, 'tags')).click();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('tags editor', JSON.stringify(await editorInfo(page)));
  const lb = page.locator('[role="listbox"]').first();
  console.log((await lb.evaluate((el) => el.parentElement.outerHTML)).slice(0, 2500));
  await page.screenshot({ path: 'shots/multi-tags.png', clip: { x: 300, y: 100, width: 600, height: 450 } });
  await page.keyboard.press('Escape');
  console.log(logs.join('\n'));
  await browser.close();
})();
