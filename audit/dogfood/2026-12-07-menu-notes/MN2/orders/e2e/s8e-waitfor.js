// The way a Playwright test would be written: press Shift+F2, wait for the dialog, type.
const L = require('./lib');
(async () => {
  let lost = 0, corrupted = 0, n = 0;
  const { browser, page, logs } = await L.launch({});
  await L.gotoGrid(page, process.argv[2] || '/orders?fail=0');
  const before = await L.rows(page);
  for (const rk of ['o-1', 'o-3', 'o-5', 'o-7', 'o-9', 'o-11', 'o-2', 'o-4', 'o-6', 'o-8', 'o-10']) {
    for (const col of ['amount', 'note']) {
      n++;
      await L.clickCell(page, rk, col);
      await page.keyboard.press('Shift+F2');
      await page.getByRole('dialog', { name: /^Note/ }).waitFor();
      await page.keyboard.type('Approved by CFO');
      await page.waitForTimeout(150);
      const v = await page.evaluate(() => document.querySelector('.ssg-note-editor-input')?.value ?? null);
      if (v !== 'Approved by CFO') lost++;
      await page.keyboard.press('Escape'); await page.waitForTimeout(250);
      const after = await L.rows(page);
      const r0 = before.find((r) => r.id === rk), r1 = after.find((r) => r.id === rk);
      if (JSON.stringify(r0) !== JSON.stringify(r1)) { corrupted++; console.log(`  ${rk}.${col}: value ${JSON.stringify(r0[col])} -> ${JSON.stringify(r1[col])}, editor had ${JSON.stringify(v)}`); }
    }
  }
  console.log(`tries ${n}, note text lost chars ${lost}, cell values overwritten ${corrupted}`);
  await browser.close();
})();
