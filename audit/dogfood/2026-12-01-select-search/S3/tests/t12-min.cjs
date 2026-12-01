const { launch, BASE, shot, popoverInfo } = require('./lib.cjs');
const log = (...a) => console.log(...a);
const cell = (page, r, c) => page.locator(`.ssg-body-row[data-row-key="${r}"] [data-ssg-col-key="${c}"]`).first();
const activeCell = (page) => page.evaluate(() => {
  const a = document.querySelector('.ssg-body-cell[aria-selected="true"]');
  return a ? a.closest('[data-row-key]').dataset.rowKey + ':' + a.dataset.ssgColKey : null;
});
const json = (page) => page.evaluate(() => document.querySelector('[data-testid=json]')?.textContent);
(async () => {
  // min1
  {
    const { browser, page, logs } = await launch();
    await page.goto(BASE + '/min1');
    await page.waitForSelector('.ssg-body-cell', { timeout: 60000 });
    await page.waitForTimeout(800);
    await cell(page, '1', 'person').click();
    await page.keyboard.type('kato', { delay: 80 });
    await page.keyboard.press('Tab');
    await page.keyboard.type('memo', { delay: 80 });
    await page.waitForTimeout(1200);
    const pi = await popoverInfo(page);
    log('min1 Tab+type: input', pi.inputValue, 'status', JSON.stringify(pi.status), 'active', await activeCell(page));
    await page.screenshot({ path: shot('12-min1.png'), clip: { x: 0, y: 100, width: 600, height: 300 } });
    await page.keyboard.press('Escape');
    await cell(page, '2', 'person').click();
    await page.keyboard.type('mori', { delay: 80 });
    await page.keyboard.press('Enter');
    await page.keyboard.type('sato', { delay: 80 });
    await page.keyboard.press('Enter');
    await page.waitForTimeout(1500);
    const pi2 = await popoverInfo(page);
    log('min1 Enter+type: input', pi2.inputValue, 'active', await activeCell(page), 'cells', await page.evaluate(() => [...document.querySelectorAll('[data-ssg-col-key=person]')].slice(0, 4).map((c) => c.textContent)));
    await browser.close();
    logs.filter((l) => !/DevTools|HMR|Fast Refresh/.test(l.text)).forEach((l) => log('LOG', l.type, l.text.slice(0, 300)));
  }
  // min2
  {
    const { browser, page, context, logs } = await launch();
    await page.goto(BASE + '/min2');
    await page.waitForSelector('.ssg-body-cell', { timeout: 60000 });
    await page.waitForTimeout(800);
    await page.evaluate(() => navigator.clipboard.writeText('W3'));
    await cell(page, '1', 'warehouse').click();
    await page.keyboard.press('Control+v');
    await page.waitForTimeout(200);
    await cell(page, '2', 'warehouse').click();
    await page.keyboard.press('Delete');
    await page.waitForTimeout(200);
    log('min2 rows', await json(page));
    log('min2 cells', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[data-ssg-col-key=warehouse]')].slice(0, 3).map((c) => c.textContent))));
    await page.screenshot({ path: shot('12-min2.png'), clip: { x: 0, y: 50, width: 700, height: 350 } });
    await browser.close();
    logs.filter((l) => !/DevTools|HMR|Fast Refresh/.test(l.text)).forEach((l) => log('LOG', l.type, l.text.slice(0, 300)));
  }
  // min3
  {
    const { browser, page, logs } = await launch();
    await page.goto(BASE + '/min3');
    await page.waitForSelector('.ssg-body-cell', { timeout: 60000 });
    await page.waitForTimeout(800);
    await cell(page, '1', 'title').click();
    await page.keyboard.type('sen', { delay: 50 });
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(100);
    const pi = await popoverInfo(page);
    log('min3 highlighted', JSON.stringify(pi.options.filter((o) => o.hl).map((o) => o.text)));
    await page.screenshot({ path: shot('12-min3.png'), clip: { x: 0, y: 50, width: 600, height: 350 } });
    await page.locator('[data-testid=outside]').click();
    await page.waitForTimeout(200);
    log('min3 after blur', await json(page));
    await cell(page, '2', 'title').click();
    await page.keyboard.type('sen', { delay: 50 });
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(200);
    log('min3 after Enter', await json(page));
    await browser.close();
    logs.filter((l) => !/DevTools|HMR|Fast Refresh/.test(l.text)).forEach((l) => log('LOG', l.type, l.text.slice(0, 300)));
  }
})();
