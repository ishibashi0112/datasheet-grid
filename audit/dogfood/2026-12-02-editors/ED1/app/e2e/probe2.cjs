const { open, shot, cellSel } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const k = '2026-11-01-E1002';
  await page.click(cellSel(k, 'start'));
  await page.keyboard.type('930');
  await page.waitForTimeout(300);
  await shot(page, '01-time-typing');
  console.log(await page.evaluate(() => {
    const ed = document.querySelector('.ssg-cell-editor');
    return ed ? ed.outerHTML.slice(0, 2000) : 'no editor';
  }));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('value', await page.evaluate((k) => window.__app.rows().find(r => r.id === k).start, k));
  // 休憩 list
  await page.click(cellSel(k, 'rest'));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  await shot(page, '02-rest-list');
  console.log(await page.evaluate(() => {
    const pops = [...document.querySelectorAll('[role="listbox"], [role="dialog"], .ssg-popover')];
    return pops.map(p => p.outerHTML.slice(0, 1500)).join('\n----\n');
  }));
  await page.keyboard.press('Escape');
  // calendar
  await page.click(cellSel(k, 'day'));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(800);
  await shot(page, '03-calendar');
  console.log(await page.evaluate(() => {
    const pops = [...document.querySelectorAll('[role="dialog"]')];
    return pops.map(p => p.outerHTML.slice(0, 2500)).join('\n----\n');
  }));
  await page.keyboard.press('Escape');
  console.log(logs.join('\n'));
  await browser.close();
})();
