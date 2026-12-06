const L = require('./lib.cjs');
const ch = (page) => page.evaluate(() => { const c = window.__app.grid().getChanges(); return `${c.rowCount} rows/${c.cellCount} cells`; });
(async () => {
  const { browser, page, logs } = await L.open();
  let c = await L.showCell(page, 'INV-2026-0003-1', 'customer');
  await page.mouse.click(c.x + 40, c.y + c.h * 0.9);
  await page.keyboard.type('C-03'); await page.waitForTimeout(350); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  console.log('after edit', await ch(page));
  // ツールチップ: 三角に乗せる / 結合の中ほどに乗せる
  c = await L.cellBox(page, 'INV-2026-0003-1', 'customer');
  for (const [dx, dy] of [[3, 3], [60, c.h / 2], [60, c.h - 8]]) {
    await page.mouse.move(c.x + dx, c.y + dy);
    await page.waitForTimeout(1000);
    const tips = await page.evaluate(() => [...document.querySelectorAll('[role="tooltip"], .ssg-tooltip')].filter((t) => t.offsetParent !== null || getComputedStyle(t).position === 'fixed').map((t) => t.textContent));
    console.log('hover', dx, Math.round(dy), tips);
    await page.mouse.move(5, 5); await page.waitForTimeout(300);
  }
  const desc = await page.evaluate(() => { const el = document.querySelector('.invoice-grid [data-row-key="INV-2026-0003-1"] [data-ssg-col-key="customer"]'); const id = el.getAttribute('aria-describedby'); return { describedby: id, text: id ? id.split(' ').map((i) => document.getElementById(i)?.textContent).join(' / ') : null }; });
  console.log('aria-describedby', desc);
  // 変更をすべて取り消す → 表を押してから Ctrl+Z
  await page.getByRole('button', { name: '変更をすべて取り消す' }).click();
  await page.waitForTimeout(300);
  console.log('after revertChanges', await ch(page));
  c = await L.cellBox(page, 'INV-2026-0003-1', 'qty');
  await page.mouse.click(c.x + 10, c.y + 10);
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
  console.log('after Ctrl+Z (focused grid)', await ch(page), await L.rowsOf(page, 'INV-2026-0003'));
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
