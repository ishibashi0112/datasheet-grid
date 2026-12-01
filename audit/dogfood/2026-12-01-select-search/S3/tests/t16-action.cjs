const { launch, BASE, shot, popoverInfo } = require('./lib.cjs');
const log = (...a) => console.log(...a);
const cell = (page, r, c) => page.locator(`.ssg-body-row[data-row-key="${r}"] [data-ssg-col-key="${c}"]`).first();
(async () => {
  const { browser, page, logs } = await launch();
  await page.goto(BASE + '/min4');
  await page.waitForSelector('.ssg-body-cell', { timeout: 60000 });
  await page.waitForTimeout(1000);
  await cell(page, '1', 'manager').click();
  const t0 = Date.now();
  await page.keyboard.type('yamada', { delay: 250 });
  // wait until option list shows yamada results
  let elapsed = null;
  for (let i = 0; i < 60; i += 1) {
    const pi = await popoverInfo(page);
    if (pi.optionCount && pi.options[0].text.includes('山田') && !pi.status.length) { elapsed = Date.now() - t0; break; }
    await page.waitForTimeout(100);
  }
  log('server action: results for yamada after', elapsed, 'ms from first key; calls', JSON.stringify(await page.evaluate(() => window.__calls)));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  log('cell', await cell(page, '1', 'manager').textContent());
  await browser.close();
  logs.filter((l) => !/DevTools|HMR|Fast Refresh/.test(l.text)).forEach((l) => log('LOG', l.type, l.text.slice(0, 300)));
})();
