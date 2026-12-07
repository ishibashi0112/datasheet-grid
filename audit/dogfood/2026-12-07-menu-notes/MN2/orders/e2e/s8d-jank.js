// Human-speed typing (80ms gaps) while the main thread is busy for 500ms (e.g. a slow re-render):
// the queued keys are delivered back to back after the jank.
const L = require('./lib');
(async () => {
  const { browser, page } = await L.launch({});
  await L.gotoGrid(page, process.argv[2] || '/orders?fail=0');
  const before = await L.rows(page);
  // warm up the lazy note editor once
  await L.clickCell(page, 'o-2', 'note');
  await page.keyboard.press('Shift+F2'); await page.waitForTimeout(400); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  for (const rk of ['o-3', 'o-4', 'o-5']) {
    await L.clickCell(page, rk, 'note');
    await page.waitForTimeout(200);
    await page.evaluate(() => setTimeout(() => { const t = performance.now(); while (performance.now() - t < 500); }, 0));
    await page.waitForTimeout(30);
    // human: Shift+F2, then type "ok" at 80ms per key (all within the 500ms jank)
    await page.keyboard.press('Shift+F2', { delay: 30 });
    await page.waitForTimeout(80);
    for (const ch of 'ok') { await page.keyboard.press(ch, { delay: 30 }); await page.waitForTimeout(80); }
    await page.waitForTimeout(800);
    const v = await page.evaluate(() => document.querySelector('.ssg-note-editor-input')?.value ?? null);
    const after = await L.rows(page);
    const ch = after.map((r, i) => [r, before[i]]).filter(([a, b]) => JSON.stringify(a) !== JSON.stringify(b)).map(([a, b]) => `${a.id}.note: ${JSON.stringify(b.note)} -> ${JSON.stringify(a.note)}`);
    console.log(`${rk}: note editor value=${JSON.stringify(v)} | cells changed so far: ${JSON.stringify(ch)}`);
    await page.keyboard.press('Escape'); await page.waitForTimeout(400);
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  }
  await browser.close();
})();
