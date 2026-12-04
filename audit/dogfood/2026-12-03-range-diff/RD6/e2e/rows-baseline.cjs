// { baseline } と { baseline, rows: true } の違い
const { chromium } = require('playwright');
const { sleep, attachLogs, cellBox, snapshot } = require('./lib.cjs');
(async () => {
  const browser = await chromium.launch();
  for (const q of ['diff=1', 'diff=1&rows=1']) {
    const page = await browser.newPage({ viewport: { width: 1400, height: 800 }, reducedMotion: 'reduce' });
    const logs = [];
    attachLogs(page, logs);
    await page.goto(`http://localhost:5676/?view=orders&${q}`);
    await page.waitForSelector('.ssg-body-row');
    await sleep(600);
    await page.click('[data-testid="import"]');
    await sleep(800);
    const b = await cellBox(page, 'J-00004', 'product', 'orders');
    await page.mouse.click(b.x, b.y, { button: 'right' });
    await sleep(300);
    const items = await page.locator('.ssg-menu-panel [role="menuitem"]').allInnerTexts();
    await page.getByRole('menuitem', { name: 'この行を削除' }).click();
    await sleep(300);
    const s = await snapshot(page, 'orders');
    const removedRows = await page.evaluate(() => [...new Set([...document.querySelectorAll('.ssg-body-row--removed')].map((r) => r.getAttribute('data-row-key')))]);
    // 消した行の上で右クリック(削除の行)
    const rb = await cellBox(page, 'J-00004', 'product').catch(() => null);
    let removedMenu = null;
    if (rb) {
      await page.mouse.click(rb.x, rb.y, { button: 'right' });
      await sleep(300);
      removedMenu = await page.locator('.ssg-menu-panel [role="menuitem"]').allInnerTexts().catch(() => null);
      await page.keyboard.press('Escape');
    }
    console.log(q, JSON.stringify({ items, ch: { rowCount: s.changes.rowCount, cellCount: s.changes.cellCount, added: s.changes.addedCount, removed: s.changes.removedCount, keys: Object.keys(s.changes) }, removedRows, bar: s.bottomBar.split('\n').filter((x) => /追加|削除|変更|未保存/.test(x)).join(' '), removedMenu, logs }));
    await page.close();
  }
  await browser.close();
})();
