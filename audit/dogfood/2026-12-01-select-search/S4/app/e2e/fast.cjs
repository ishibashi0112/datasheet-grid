const { open, clickCell, cellText } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  // 速い入力: セルを選んで打つ → Enter → 次の行 … を 8 行
  await clickCell(page, 'IN-00002', 'equipmentId');
  const codes = ['CT-010', 'EV-021', 'P-033', 'AC-044', 'B-055', 'TR-066', 'G-077', 'WH-008'];
  for (const c of codes) {
    await page.keyboard.type(c, { delay: 0 });
    await page.keyboard.press('Enter');
  }
  await page.waitForTimeout(500);
  const got = [];
  for (let i = 0; i < codes.length; i++) got.push(await cellText(page, `IN-${String(i + 2).padStart(5, '0')}`, 'equipmentId'));
  console.log(codes.map((c, i) => `${c} → ${got[i]} ${got[i].endsWith(c) ? 'OK' : 'NG'}`).join('\n'));
  console.log('changes', await page.evaluate(() => window.__rowsChanges.length), 'active', await page.evaluate(() => window.__getGrid().getActiveCell()));
  // Tab で横へ: 設備 → (設置場所は読み取り専用) → 点検者
  await clickCell(page, 'IN-00012', 'equipmentId');
  await page.keyboard.type('FH-012', { delay: 0 });
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.type('外部', { delay: 0 }).catch(() => {});
  await page.waitForTimeout(300);
  console.log('after Tab Tab', await page.evaluate(() => window.__getGrid().getActiveCell()), await cellText(page, 'IN-00012', 'equipmentId'), await page.evaluate(() => document.activeElement.className));
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
