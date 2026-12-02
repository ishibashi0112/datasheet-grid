const { open, shot, sleep, frames, changes } = require('./lib.cjs');
(async () => {
  const base = process.argv[2] || 'http://localhost:5643/';
  const { browser, page, logs, loadMs } = await open(base);
  console.log('loadMs', loadMs);
  await sleep(800);
  await shot(page, 'smoke-top.png');
  // Ctrl+End
  await page.locator('.ssg-body-cell').first().click();
  await page.keyboard.press('Control+End');
  await frames(page, 3);
  await sleep(300);
  await shot(page, 'smoke-ctrl-end.png');
  const active = await page.evaluate(() => window.__e3.grid().getActiveCell());
  console.log('active after Ctrl+End', JSON.stringify(active));
  const rowInfo = await page.evaluate(() => [...document.querySelectorAll('[data-ssg-new-row]')].map((e) => e.className + ' ' + e.getAttribute('data-ssg-new-row') + ' rowindex=' + e.getAttribute('aria-rowindex')));
  console.log(rowInfo);
  console.log(logs.join('\n'));
  await browser.close();
})();
