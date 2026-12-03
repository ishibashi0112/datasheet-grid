const { open, cell, row } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/');
  const log = (...a) => console.log(...a);
  const cases = [
    ['memo', 'Taxi again'],
    ['amount', '1234'],
    ['time', '1430'],
    ['date', '12/24'],
    ['approvedAt', '12/24 10:00'],
  ];
  let id = 1;
  for (const [col, text] of cases) {
    await (await cell(page, id, col)).click();
    const before = (await row(page, id))[col];
    await page.keyboard.type(text);
    // 保存ボタンを押す(グリッドの外)
    await page.locator('h1').click();
    await page.waitForTimeout(250);
    log(col, JSON.stringify(text), 'blur outside:', JSON.stringify(before), '->', JSON.stringify((await row(page, id))[col]));
    id++;
  }
  // multi: open, toggle, click outside
  await (await cell(page, 8, 'tags')).click();
  const b = (await row(page, 8)).tags;
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');
  await page.locator('h1').click();
  await page.waitForTimeout(250);
  log('tags blur outside', JSON.stringify(b), '->', JSON.stringify((await row(page, 8)).tags));
  // single select
  await (await cell(page, 9, 'category')).click();
  const c = (await row(page, 9)).category;
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  await page.locator('h1').click();
  await page.waitForTimeout(250);
  log('category blur outside', c, '->', (await row(page, 9)).category);
  // inside grid: type time then click another cell
  await (await cell(page, 10, 'time')).click();
  const t0 = (await row(page, 10)).time;
  await page.keyboard.type('1430');
  await (await cell(page, 12, 'memo')).click();
  await page.waitForTimeout(250);
  log('time then click other cell', t0, '->', (await row(page, 10)).time);
  await (await cell(page, 11, 'approvedAt')).click();
  const d0 = (await row(page, 11)).approvedAt;
  await page.keyboard.type('12/24 10:00');
  await (await cell(page, 12, 'memo')).click();
  await page.waitForTimeout(250);
  log('datetime then click other cell', d0, '->', (await row(page, 11)).approvedAt);
  console.log(logs.join('\n'));
  await browser.close();
})();
