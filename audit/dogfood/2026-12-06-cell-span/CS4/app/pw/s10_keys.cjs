const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  const press = async (k, label) => { await page.keyboard.press(k); await page.waitForTimeout(120); const s = await L.state(page); console.log(`${label || k}: active ${JSON.stringify(s.active)} range ${JSON.stringify(s.range)}`); return s; };
  // INV-2 の 3 行目の品目(view row 5, col 2)から
  let c = await L.showCell(page, 'INV-2026-0002-3', 'itemCode');
  await page.mouse.click(c.x + 20, c.y + 10);
  console.log('start', await L.state(page));
  await press('ArrowLeft', '← into customer merge');
  await press('ArrowLeft', '← into invoiceNo merge');
  await press('ArrowRight', '→ back to customer');
  await press('ArrowRight', '→ exit (expect row 5 col 2)');
  await press('ArrowLeft');
  await press('ArrowDown', '↓ from merge (expect row 10)');
  await press('ArrowUp', '↑ into INV-2 merge from below (expect active row 3)');
  await press('ArrowUp', '↑ exit above (expect row 2)');
  // 小計の行で Tab / Shift+Tab
  c = await L.showCell(page, 'INV-2026-0002-6', 'itemCode');
  await page.mouse.click(c.x + 20, c.y + 10);
  await press('ArrowDown', '↓ into subtotal (expect row 9 col 2)');
  await press('Tab', 'Tab (expect col 6 amount)');
  await press('Shift+Tab', 'Shift+Tab (expect col 2)');
  await press('ArrowRight', '→ (expect col 6)');
  await press('ArrowLeft', '← (expect col 2)');
  await press('ArrowUp', '↑ from subtotal (expect row 8 col 2)');
  // 数量(col 3)の列で小計の行へ下りて、もう一度下へ
  c = await L.showCell(page, 'INV-2026-0002-6', 'qty');
  await page.mouse.click(c.x + 20, c.y + 10);
  await press('ArrowDown', '↓ into subtotal from qty (expect active row 9 col 2)');
  await press('ArrowDown', '↓ again (expect row 10 col 3 = remembered col)');
  await press('ArrowUp', '↑ back into subtotal');
  await press('ArrowUp', '↑ (expect row 8 col 3)');
  // Shift+矢印で広げて縮める
  c = await L.showCell(page, 'INV-2026-0002-1', 'itemCode', 'start');
  await page.mouse.click(c.x + 20, c.y + 10);
  await press('Shift+ArrowLeft', 'Shift+← (expect rows 3..9 cols 1..2)');
  await press('Shift+ArrowLeft', 'Shift+← (expect rows 3..9 cols 0..2)');
  await press('Shift+ArrowRight', 'Shift+→ (shrink to cols 1..2)');
  await press('Shift+ArrowRight', 'Shift+→ (shrink to col 2 rows 3..3?)');
  await press('Shift+ArrowDown', 'Shift+↓');
  await press('Shift+ArrowUp', 'Shift+↑');
  // Ctrl+矢印 / PageDown
  c = await L.showCell(page, 'INV-2026-0001-1', 'customer', 'start');
  await page.mouse.click(c.x + 20, c.y + 10);
  await press('Control+ArrowDown', 'Ctrl+↓ on customer col');
  await press('Control+ArrowUp', 'Ctrl+↑');
  await press('PageDown', 'PageDown');
  await press('PageDown', 'PageDown');
  await press('PageUp', 'PageUp');
  await press('Control+End', 'Ctrl+End');
  await press('Control+Home', 'Ctrl+Home');
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
