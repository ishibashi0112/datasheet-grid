const { launch, BASE, shot, cellOf, rowOf, changeCount, popoverInfo } = require('./lib.cjs');
const log = (...a) => console.log(...a);
(async () => {
  const { browser, page, logs } = await launch();
  await page.goto(BASE + (process.env.PATH_ || '/employees'));
  await page.waitForSelector('.ssg-body-cell', { timeout: 60000 });
  await page.waitForTimeout(1000);
  // Enter with highlight
  await cellOf(page, 'E00006', 'title').click();
  await page.keyboard.type('sen', { delay: 30 });
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  log('Enter w/ highlight ->', JSON.stringify((await rowOf(page, 'E00006'))?.title));
  // Tab with highlight
  await cellOf(page, 'E00007', 'title').click();
  await page.keyboard.type('sen', { delay: 30 });
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(150);
  log('Tab w/ highlight ->', JSON.stringify((await rowOf(page, 'E00007'))?.title));
  // blur by clicking another grid cell with highlight
  await cellOf(page, 'E00008', 'title').click();
  await page.keyboard.type('sen', { delay: 30 });
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(100);
  await cellOf(page, 'E00012', 'email').click();
  await page.waitForTimeout(200);
  log('click other cell w/ highlight ->', JSON.stringify((await rowOf(page, 'E00008'))?.title));
  // blur outside grid with highlight
  await cellOf(page, 'E00009', 'title').click();
  await page.keyboard.type('sen', { delay: 30 });
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(100);
  await page.locator('[data-testid=outside-input]').click();
  await page.waitForTimeout(200);
  log('click outside grid w/ highlight ->', JSON.stringify((await rowOf(page, 'E00009'))?.title));
  // dblclick-open (no typing), arrow down, blur outside
  await cellOf(page, 'E00010', 'title').dblclick();
  await page.waitForTimeout(100);
  const pi = await popoverInfo(page);
  log('dblclick open', pi.inputValue, 'hl', pi.options.filter((o) => o.hl).map((o) => o.text));
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(100);
  const pi2 = await popoverInfo(page);
  log('after down', pi2.options.filter((o) => o.hl).map((o) => o.text));
  await page.locator('[data-testid=outside-input]').click();
  await page.waitForTimeout(200);
  log('dblclick+down+blur ->', JSON.stringify((await rowOf(page, 'E00010'))?.title), 'orig was ?');
  await browser.close();
  logs.filter((l) => l.type !== 'info' && l.type !== 'log').forEach((l) => console.log(l.type, l.text.slice(0, 300)));
})();
