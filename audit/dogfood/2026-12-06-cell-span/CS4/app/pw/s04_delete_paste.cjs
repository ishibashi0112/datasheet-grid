const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  // Delete on merged customer
  let c = await L.showCell(page, 'INV-2026-0003-1', 'customer');
  console.log('hit', await L.hitAt(page, c.x + 60, c.y + c.h - 5));
  await page.mouse.click(c.x + 60, c.y + c.h - 5);
  await L.clearLog(page);
  await page.keyboard.press('Delete');
  await page.waitForTimeout(300);
  console.log('4. Delete customer', JSON.stringify(await L.lastLog(page)), await L.state(page));
  console.log('   rows', await L.rowsOf(page, 'INV-2026-0003'));
  await page.screenshot({ path: __dirname + '/shots/04_after_delete.png' });
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  console.log('   after undo rows', await L.rowsOf(page, 'INV-2026-0003'));
  // Delete on subtotal
  await L.clearLog(page);
  c = await L.showCell(page, 'INV-2026-0003-S', 'itemCode');
  console.log('hit sub', await L.hitAt(page, c.x + 300, c.y + c.h / 2));
  await page.mouse.click(c.x + 300, c.y + c.h / 2);
  await page.keyboard.press('Delete');
  await page.waitForTimeout(300);
  console.log('5. Delete subtotal', JSON.stringify(await L.lastLog(page)), await L.state(page));
  // Type on subtotal
  await page.keyboard.type('9');
  await page.waitForTimeout(300);
  console.log('   typing on subtotal -> focus', await page.evaluate(() => document.activeElement?.tagName + ' ' + document.activeElement?.className));
  await page.keyboard.press('Escape');
  // Paste one text value onto subtotal
  await page.evaluate(() => navigator.clipboard.writeText('値引き'));
  await L.clearLog(page);
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(400);
  console.log('6. paste onto subtotal', JSON.stringify(await L.lastLog(page)));
  // Paste 2-col x 2-row TSV starting at 数量 of the last line of INV-3 (crosses into subtotal row)
  c = await L.showCell(page, 'INV-2026-0003-3', 'qty');
  await page.mouse.click(c.x + 20, c.y + c.h / 2);
  await page.evaluate(() => navigator.clipboard.writeText('5\t個\n7\t個'));
  await L.clearLog(page);
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(400);
  console.log('7. paste 2x2 into line+subtotal', JSON.stringify(await L.lastLog(page)));
  console.log('   rows', await L.rowsOf(page, 'INV-2026-0003'));
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
