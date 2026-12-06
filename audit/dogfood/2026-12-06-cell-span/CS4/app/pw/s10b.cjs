const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  const press = async (k, label) => { await page.keyboard.press(k); await page.waitForTimeout(120); const s = await L.state(page); console.log(`${label || k}: active ${JSON.stringify(s.active)} range ${JSON.stringify(s.range)}`); return s; };
  // 結合の無い所: INV-2 の 2 行目の数量(row 4, col 3)
  let c = await L.showCell(page, 'INV-2026-0002-2', 'qty');
  await page.mouse.click(c.x + 20, c.y + 10);
  await press('Shift+ArrowRight');
  await press('Shift+ArrowDown');
  await press('Shift+ArrowLeft');
  await press('Shift+ArrowLeft');
  // ここで打つとどのセルが編集されるか
  c = await L.showCell(page, 'INV-2026-0002-1', 'itemCode', 'start');
  await page.mouse.click(c.x + 20, c.y + 10);
  await press('Shift+ArrowLeft');
  await press('Shift+ArrowRight');
  await press('Shift+ArrowRight');
  await page.screenshot({ path: __dirname + '/shots/10b_shift.png', clip: { x: 0, y: 140, width: 1100, height: 420 } });
  await browser.close();
})();
