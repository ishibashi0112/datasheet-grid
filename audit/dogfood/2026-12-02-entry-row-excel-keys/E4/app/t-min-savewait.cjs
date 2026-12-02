const { chromium } = require('playwright');
(async () => {
  for (const scenario of ['added-then-deleted', 'updated-then-deleted', 'saved-row-deleted']) {
    const browser = await chromium.launch();
    const page = await browser.newPage();
    const logs = []; page.on('console', (m) => { if (!/vite|DevTools/.test(m.text())) logs.push(m.type() + ' ' + m.text()); });
    await page.goto('http://localhost:5644/min/savewait.html');
    await page.waitForSelector('.ssg-body-row');
    const state = (l) => page.evaluate((l) => { const c = window.__g().getChanges(); return `${l}: rows=[${window.__rows.map((r) => r.id + ':' + r.name).join(', ')}] added=[${(c.added || []).map((a) => a.rowKey)}] upd=[${c.rows.map((r) => r.rowKey + ':' + r.columnKeys)}] removed=[${(c.removed || []).map((r) => r.rowKey)}] server=[${window.__server().map((r) => r.id + ':' + r.name)}]`; }, l);
    const del = (id) => page.evaluate((id) => window.__g().applyRows((prev) => prev.filter((r) => r.id !== id)), id);
    if (scenario === 'added-then-deleted') {
      await page.click('[data-ssg-new-row] .ssg-body-cell >> nth=0');
      await page.keyboard.type('banana'); await page.keyboard.press('Enter');
      console.log(await state('A added n1'));
      await page.evaluate(() => window.__startSave());
      await del('n1');
      console.log(await state('A deleted n1 during wait'));
      await page.evaluate(() => window.__resolve());
      await page.waitForTimeout(100);
      console.log(await state('A after save'));
    } else if (scenario === 'updated-then-deleted') {
      await page.click('.ssg-body-row[aria-rowindex="2"] .ssg-body-cell >> nth=0');
      await page.keyboard.type('apple'); await page.keyboard.press('Enter');
      console.log(await state('B edited a'));
      await page.evaluate(() => window.__startSave());
      await del('a');
      console.log(await state('B deleted a during wait'));
      await page.evaluate(() => window.__resolve());
      await page.waitForTimeout(100);
      console.log(await state('B after save'));
    } else {
      // 送った削除(b)を待つ間に Ctrl+Z で戻す
      await page.click('.ssg-body-row[aria-rowindex="2"] .ssg-body-cell >> nth=0');
      await del('b');
      console.log(await state('C deleted b'));
      await page.evaluate(() => window.__startSave());
      await page.locator('.ssg-shell').focus();
      await page.keyboard.press('Control+z');
      console.log(await state('C undo delete during wait'));
      await page.evaluate(() => window.__resolve());
      await page.waitForTimeout(100);
      console.log(await state('C after save'));
    }
    console.log(logs.join('\n'));
    await browser.close();
  }
})();
