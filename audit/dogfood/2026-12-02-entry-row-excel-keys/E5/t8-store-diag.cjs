const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '?rows=50&mode=store');
  let seen = 0;
  const mark = (label) => { const fresh = logs.slice(seen); seen = logs.length; console.log(`## ${label}: ${fresh.length ? fresh.map((l) => l.split('\n')[0].slice(0, 220)).join(' || ') : '(なし)'}`); };
  mark('load');
  await page.click('.ssg-body-row[data-row-key="L-000002"] [data-ssg-col-key=qty]'); await page.keyboard.type('9'); await page.keyboard.press('Enter'); await page.waitForTimeout(200); mark('edit cell 1');
  await page.keyboard.type('8'); await page.keyboard.press('Enter'); await page.waitForTimeout(200); mark('edit cell 2');
  await page.keyboard.press('Control+z'); await page.waitForTimeout(200); mark('undo');
  await page.click('#btn-add'); await page.keyboard.type('n-1'); await page.keyboard.press('Enter'); await page.waitForTimeout(200); mark('add row');
  await page.keyboard.press('Control+z'); await page.waitForTimeout(200); mark('undo add');
  await browser.close();
})();
