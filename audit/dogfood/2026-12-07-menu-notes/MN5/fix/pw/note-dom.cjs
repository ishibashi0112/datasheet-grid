const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.setup(process.argv[2] || '');
  await L.rightClickCell(page, 'H-000005', 'staff');
  await L.chooseMenu(page, 'メモを追加');
  await page.waitForTimeout(500);
  console.log(await L.noteDialog(page));
  console.log(await page.evaluate(() => document.querySelector('[role="dialog"]')?.outerHTML));
  await page.screenshot({ path: '/tmp/dogfood-mn/MN5/shots/note1.png' });
  console.log(logs.join('\n'));
  await browser.close();
})();
