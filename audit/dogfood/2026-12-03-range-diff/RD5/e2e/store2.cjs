const fs = require('fs');
const { open } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open(`http://localhost:5675/?presence=off&rows=store`);
  for (const variant of ['snapshot', 'clone']) {
    await page.evaluate((v) => { const a = window.__app; const snap = a.rows(); /* = snapshot(rows()) */ a.setBaseline(v === 'snapshot' ? snap : structuredClone(snap)); a.flush(); }, variant);
    await page.waitForTimeout(300);
    const key = variant === 'snapshot' ? 'S-00004' : 'S-00005';
    await page.locator(`.ssg-body-row[data-row-key="${key}"] [data-ssg-col-key="memo"]`).click();
    await page.keyboard.type('zz' + variant); await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    console.log(variant, await page.evaluate((k) => ({ cells: window.__app.grid.getChanges().cellCount, base: window.__app.baseline().find((r) => r.id === k).memo, cur: window.__app.rawRows().find((r) => r.id === k).memo }), key));
  }
  await browser.close();
})();
