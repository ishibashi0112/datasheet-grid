const { launch, BASE, cellOf, rowOf, changeCount, popoverInfo } = require('./lib.cjs');
const log = (...a) => console.log(...a);
(async () => {
  const { browser, page, logs } = await launch();
  await page.goto(BASE + '/employees');
  await page.waitForSelector('.ssg-body-cell', { timeout: 60000 });
  await page.waitForTimeout(800);
  await cellOf(page, 'E00005', 'department').click();
  const seq = ['legal', 'tax', 'brand', 'sre', 'pr', 'recruit'];
  for (const s of seq) { await page.keyboard.type(s, { delay: 0 }); await page.keyboard.press('Enter'); }
  await page.waitForTimeout(500);
  for (let i = 0; i < seq.length; i += 1) {
    const id = 'E000' + String(5 + i).padStart(2, '0');
    log(seq[i], '->', id, (await rowOf(page, id))?.department);
  }
  // title free text fast, Tab across
  await cellOf(page, 'E00012', 'title').click();
  for (const s of ['Intern', 'Advisor', 'Contractor']) { await page.keyboard.type(s, { delay: 0 }); await page.keyboard.press('Enter'); }
  await page.waitForTimeout(400);
  for (const id of ['E00012', 'E00013', 'E00014']) log('title', id, (await rowOf(page, id))?.title);
  log('popover open', (await popoverInfo(page)).open);
  await browser.close();
  logs.filter((l) => !/DevTools|HMR|Fast Refresh/.test(l.text)).forEach((l) => log('LOG', l.type, l.text.slice(0, 300)));
})();
