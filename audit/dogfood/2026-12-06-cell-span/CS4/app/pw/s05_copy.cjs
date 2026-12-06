const L = require('./lib.cjs');
const fs = require('fs');
(async () => {
  const { browser, page, logs } = await L.open();
  // a. INV-1 全体(A1:G3)を押して Shift+押す で選ぶ
  let a = await L.showCell(page, 'INV-2026-0001-1', 'invoiceNo', 'start');
  await page.mouse.click(a.x + 20, a.y + 10);
  let b = await L.cellBox(page, 'INV-2026-0001-S', 'amount');
  await L.shiftClick(page, b.x + 20, b.y + 10);
  console.log('a. range', await L.state(page));
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(400);
  let clip = await L.readClipboard(page);
  console.log('a. text/plain:\n' + clip['text/plain']);
  fs.writeFileSync(__dirname + '/shots/05a.html', clip['text/html'] || '');
  console.log('a. html:', (clip['text/html'] || '').replace(/<style[\s\S]*?<\/style>/, '').replace(/ style="[^"]*"/g, '').slice(0, 3000));
  // b. 結合した取引先 1 つだけ
  a = await L.showCell(page, 'INV-2026-0002-1', 'customer', 'start');
  await page.mouse.click(a.x + 20, a.y + 50);
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(400);
  clip = await L.readClipboard(page);
  console.log('b. single merged cell text/plain:', JSON.stringify(clip['text/plain']));
  console.log('b. html:', (clip['text/html'] || '').replace(/<style[\s\S]*?<\/style>/, '').replace(/ style="[^"]*"/g, '').slice(0, 1500));
  // c. 小計の行の横の結合 1 つ
  a = await L.cellBox(page, 'INV-2026-0002-S', 'itemCode');
  await page.mouse.click(a.x + 200, a.y + 10);
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(400);
  clip = await L.readClipboard(page);
  console.log('c. subtotal text/plain:', JSON.stringify(clip['text/plain']));
  console.log('c. html:', (clip['text/html'] || '').replace(/<style[\s\S]*?<\/style>/, '').replace(/ style="[^"]*"/g, '').slice(0, 1500));
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
