// Type immediately after Shift+F2 / menu "Add note": where do the first keys go?
const L = require('./lib');
(async () => {
  const { browser, page, logs } = await L.launch({});
  await page.goto(L.BASE + '/orders'); await page.evaluate(() => localStorage.clear());
  await L.gotoGrid(page, '/orders?fail=0');
  const before = await L.rows(page);
  for (let i = 0; i < 4; i++) {
    const rk = `o-${11 + i}`;
    await L.clickCell(page, rk, 'note');
    const t0 = Date.now();
    await page.keyboard.press('Shift+F2');
    if (process.env.WAIT === '1') await page.locator('[role="dialog"]').waitFor();
    const t1 = Date.now();
    await page.keyboard.type('Hello world');
    await page.waitForTimeout(300);
    const info = await page.evaluate(() => ({
      open: !!document.querySelector('[role="dialog"]'),
      value: document.querySelector('.ssg-note-editor-input')?.value ?? null,
      focus: document.activeElement?.className,
      cellEditor: !!document.querySelector('.ssg-cell-editor'),
      cellEditorValue: document.querySelector('.ssg-cell-editor input, .ssg-cell-editor textarea')?.value ?? null,
    }));
    console.log(`#${i} ${rk} wait=${t1 - t0}ms`, JSON.stringify(info));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
  }
  const after = await L.rows(page);
  const changed = after.map((r, i) => [r, before[i]]).filter(([a, b]) => JSON.stringify(a) !== JSON.stringify(b)).map(([a, b]) => `${a.id}: ${JSON.stringify(b.note)} -> ${JSON.stringify(a.note)}`);
  console.log('changed rows', JSON.stringify(changed), 'rowsChanges', await page.evaluate(() => window.__mn2.rowsChanges.length));
  console.log(logs.filter((l) => !/HMR|Fast Refresh|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
