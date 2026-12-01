// 14b. フィルハンドルで上司を下へ埋める(別の上司の行にかかる)
const { launch, checkTree, shot, cellBox } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await launch({ query: '?initial=off&depth=all' });
  const t = await page.evaluate(() => {
    const rows = window.__rows;
    const S1 = rows.filter((r) => r.title === '課長')[0];
    const L1 = rows.find((r) => r.managerId === S1.id && r.title === '係長');
    const kids = rows.filter((r) => r.managerId === L1.id);
    const last = kids[kids.length - 1];
    return { L1: L1.id, last: last.id };
  });
  await page.evaluate((k) => window.__grid.scrollToRow(window.__grid.getViewRowIndex(k), { align: 'center' }), t.last);
  await page.waitForTimeout(300);
  const below = await page.evaluate((k) => {
    const i = window.__grid.getViewRowIndex(k);
    const keyAt = (j) => document.querySelector(`.ssg-body-row[data-pane="center"][data-row-index="${j}"]`)?.getAttribute('data-row-key');
    return [keyAt(i + 1), keyAt(i + 2)].map((k) => ({ k, m: window.__rows.find((r) => r.id === k).managerId, title: window.__rows.find((r) => r.id === k).title }));
  }, t.last);
  console.log('引く先の 2 行:', JSON.stringify(below), '埋める値', t.L1);
  const fb = await cellBox(page, t.last, 'managerId');
  await page.mouse.click(fb.x + 30, fb.y + fb.height / 2);
  await page.waitForTimeout(200);
  const h = await page.locator('.ssg-fill-handle').boundingBox();
  await page.mouse.move(h.x + 4, h.y + 4);
  await page.mouse.down();
  await page.mouse.move(h.x + 4, h.y + 4 + 36 * 2 - 6, { steps: 8 });
  await page.waitForTimeout(200);
  await shot(page, 's14b-fill-drag');
  await page.mouse.up();
  await page.waitForTimeout(500);
  console.log('フィル後:', JSON.stringify(await page.evaluate((b) => b.map((x) => `${x.k}:${window.__rows.find((r) => r.id === x.k).managerId}`), below)));
  await checkTree(page, 'フィルで別の上司の行も埋めた');
  console.log('アクティブセル / 選択:', JSON.stringify(await page.evaluate(() => [window.__grid.getActiveCell(), window.__grid.getSelection()])));
  await shot(page, 's14b-fill-after');
  // 埋めたあとのボタンで「連続データ」に選び直す
  const opt = page.locator('.ssg-fill-options');
  console.log('埋めたあとのボタン:', await opt.count());
  if (await opt.count()) {
    const snapshot = await page.evaluate(() => Object.fromEntries(window.__rows.map((r) => [r.id, r.managerId])));
    await opt.click();
    await page.waitForTimeout(300);
    const items = await page.evaluate(() => [...document.querySelectorAll('.ssg-fill-menu [role^="menuitem"]')].map((e) => `${e.textContent}:${e.getAttribute('aria-disabled')}`));
    console.log('メニュー:', JSON.stringify(items));
    await shot(page, 's14b-fill-menu');
    const series = page.locator('.ssg-fill-menu [role^="menuitem"]', { hasText: '連続' });
    if (await series.count()) {
      await series.first().click();
      await page.waitForTimeout(500);
      const diff = await page.evaluate((snap) => window.__rows.filter((r) => snap[r.id] !== r.managerId).map((r) => `${r.id}(${r.title}) ${snap[r.id]}→${r.managerId}`), snapshot);
      console.log('連続データに選び直して変わった行:', JSON.stringify(diff));
      await checkTree(page, '選び直した後');
      await shot(page, 's14b-fill-series');
    }
  }
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(400);
  console.log('元に戻す:', JSON.stringify(await page.evaluate((b) => b.map((x) => `${x.k}:${window.__rows.find((r) => r.id === x.k).managerId}`), below)));
  await checkTree(page, 'フィルを元に戻す');
  console.log('--- console');
  console.log(logs.join('\n'));
  await browser.close();
})();
