const { open, rowVal, clickCell, editorState } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open();
  const k = '2026-11-02-E1002';
  for (const [col, v] of [['approvedAt', '2026-12-01T09:30:00'], ['approvedAt', '2026-12-01 09:30'], ['start', '09:30:00'], ['start', '9:30'], ['day', '2026-12-01T00:00:00']]) {
    await page.evaluate(([k, col, v]) => window.__app.grid().applyRows((prev) => prev.map((r) => r.id === k ? { ...r, [col]: v } : r), { undoable: false }), [k, col, v]);
    await page.waitForTimeout(200);
    const el = await page.evaluate(([k, col]) => { const c = document.querySelector(`[data-row-key="${k}"] [data-ssg-col-key="${col}"]`); return { t: c?.textContent, inv: c?.className.includes('invalid') }; }, [k, col]);
    await clickCell(page, k, col); await page.keyboard.press('F2'); await page.waitForTimeout(150);
    const ed = (await editorState(page)).value;
    await page.keyboard.press('Escape');
    console.log(`${col} value ${JSON.stringify(v)} -> cell ${JSON.stringify(el.t)} invalidMark=${el.inv} editor=${JSON.stringify(ed)}`);
  }
  await browser.close();
})();
