// 20,000 行で項目を押してから描き終わるまでの時間(参考値)
const L = require('./lib.cjs');
(async () => {
  const q = process.argv[2] || '';
  const { browser, page } = await L.setup(q);
  const res = {};
  const measure = async (label, act) => {
    const n0 = await L.logLen(page);
    const t0 = await page.evaluate(() => performance.now());
    await act();
    await page.waitForFunction((n) => window.__mn5.log.length > n && window.__mn5.log.slice(n).some((e) => e.kind === 'rowsChange'), n0, { timeout: 10000 }).catch(() => {});
    const t1 = await page.evaluate(() => window.__mn5.log.filter((e) => e.kind === 'rowsChange').slice(-1)[0]?.t);
    const t2 = await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(performance.now())))));
    (res[label] ||= []).push(`${Math.round(t1 - t0)}/${Math.round(t2 - t0)}`);
  };
  const choose = async (rk, ck, label) => {
    const b = await L.cellBox(page, rk, ck);
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { button: 'right' });
    await page.waitForSelector('.ssg-menu-panel');
    const item = page.locator('.ssg-menu-panel [role="menuitem"]', { hasText: label }).first();
    const ib = await item.boundingBox();
    await page.mouse.click(ib.x + ib.width / 2, ib.y + ib.height / 2);
  };
  for (let i = 0; i < 3; i++) {
    await L.clickCell(page, 'H-000005', 'staff');
    await L.clickCell(page, 'H-000007', 'content', { modifiers: ['Shift'] });
    await measure('delete3', () => choose('H-000006', 'staff', '3 行を削除'));
    await measure('undo', () => page.keyboard.press('Control+Z'));
    await L.clickCell(page, 'H-000005', 'staff');
    await L.clickCell(page, 'H-000007', 'content', { modifiers: ['Shift'] });
    await measure('insert3', () => choose('H-000006', 'staff', '上に 3 行を挿入'));
    await measure('undo2', () => page.keyboard.press('Control+Z'));
    await L.clickCell(page, 'H-000005', 'staff');
    await L.clickCell(page, 'H-000007', 'content', { modifiers: ['Shift'] });
    await measure('clear', () => choose('H-000006', 'staff', '内容を消す'));
    await measure('undo3', () => page.keyboard.press('Control+Z'));
    await page.waitForTimeout(300);
  }
  // 全選択して内容を消す(20,000 行 x 20 列)
  await L.clickCell(page, 'H-000005', 'staff');
  await page.keyboard.press('Control+A');
  await measure('clearAll', () => choose('H-000006', 'staff', '内容を消す'));
  await measure('undoAll', () => page.keyboard.press('Control+Z'));
  console.log(q || 'signal', JSON.stringify(res));
  await browser.close();
})();
