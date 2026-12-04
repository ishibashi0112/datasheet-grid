const { open, barText } = require('./common');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  await fetch(require('./common').BASE + '/api/inventory', { method: 'DELETE' });
  const { browser, page, logs } = await open('/');
  const items = () => page.evaluate(() => [...document.querySelectorAll('[role=menu] [role^=menuitem]')].map((e) => e.textContent.trim()));
  const rclick = async (sel) => {
    const b = await page.locator(sel).first().boundingBox();
    await page.mouse.move(b.x + 20, b.y + 10);
    await page.mouse.down({ button: 'right' }); await page.mouse.up({ button: 'right' });
    await sleep(500);
  };
  // 削除の行
  await page.evaluate(() => window.__rd2.grid().setScrollPosition({ top: 58 * 36 }));
  await sleep(500);
  await rclick('[data-row-key="SKU-0063"].ssg-body-row--removed:not([data-pane="left"]) [data-ssg-col-key="qty"]');
  console.log('removed row menu:', JSON.stringify(await items()), 'lastCtx', JSON.stringify(await page.evaluate(() => window.__lastCtx)));
  await page.keyboard.press('Escape');
  // 削除の行の行番号
  await rclick('[data-row-key="SKU-0063"].ssg-body-row--removed .ssg-row-header-cell');
  console.log('removed row header menu:', JSON.stringify(await items()), 'lastCtx', JSON.stringify(await page.evaluate(() => window.__lastCtx)));
  await page.keyboard.press('Escape');
  // 追加の行
  const addedKey = await page.evaluate(() => { const b = new Set(window.__rd2.baseline().map((r) => r.sku)); return window.__rd2.rows().find((r) => !b.has(r.sku)).sku; });
  const vi = await page.evaluate((k) => window.__rd2.grid().getViewRowIndex(k), addedKey);
  await page.evaluate((v) => window.__rd2.grid().setScrollPosition({ top: Math.max(0, v - 3) * 36 }), vi);
  await sleep(500);
  await rclick(`[data-row-key="${addedKey}"] [data-ssg-col-key="name"]`);
  console.log(`added row ${addedKey}@${vi} menu:`, JSON.stringify(await items()));
  if ((await items()).includes('Revert this row')) {
    await page.getByRole('menuitem', { name: 'Revert this row' }).click();
    await sleep(400);
    console.log('  after revert row: still in rows?', await page.evaluate((k) => window.__rd2.rows().some((r) => r.sku === k), addedKey), 'bar:', await barText(page));
    await page.keyboard.press('Control+z'); await sleep(300);
    console.log('  after Ctrl+Z: in rows?', await page.evaluate((k) => window.__rd2.rows().some((r) => r.sku === k), addedKey), 'bar:', await barText(page));
  } else await page.keyboard.press('Escape');
  // 範囲を選んで右クリック(変更のセルを含む)
  await page.evaluate(() => window.__rd2.grid().setScrollPosition({ top: 0 }));
  await sleep(400);
  await page.locator('[data-row-key="SKU-0014"] [data-ssg-col-key="warehouse"]').first().click();
  await page.locator('[data-row-key="SKU-0017"] [data-ssg-col-key="updatedAt"]').first().click({ modifiers: ['Shift'] });
  await sleep(300);
  await rclick('[data-row-key="SKU-0016"] [data-ssg-col-key="unitPrice"]');
  console.log('range menu:', JSON.stringify(await items()));
  await page.keyboard.press('Escape');
  // revertChanges(): 全部を先月へ
  const t0 = Date.now();
  await page.evaluate(() => window.__rd2.grid().revertChanges());
  await sleep(600);
  const rv = await page.evaluate(() => {
    const rows = window.__rd2.rows(), base = window.__rd2.baseline();
    return { len: rows.length, baseLen: base.length, sameOrder: rows.map((r) => r.sku).join() === base.map((r) => r.sku).join(), sameValues: JSON.stringify(rows) === JSON.stringify(base) };
  });
  console.log('revertChanges():', JSON.stringify(rv), 'bar:', await barText(page), 'save:', await page.textContent('[data-testid=save]'));
  await page.locator('[data-row-key="SKU-0005"] [data-ssg-col-key="name"]').first().click();
  await page.keyboard.press('Control+z');
  await sleep(600);
  console.log('after Ctrl+Z:', 'bar:', await barText(page), 'rows', await page.evaluate(() => window.__rd2.rows().length));
  // 一部の行だけ: revertChanges([keys])
  const keys = await page.evaluate(() => { const b = new Set(window.__rd2.baseline().map((r) => r.sku)); const cur = new Set(window.__rd2.rows().map((r) => r.sku)); const added = window.__rd2.rows().filter((r) => !b.has(r.sku)).slice(0, 2).map((r) => r.sku); const removed = window.__rd2.baseline().filter((r) => !cur.has(r.sku)).slice(0, 2).map((r) => r.sku); return ['SKU-0016', ...added, ...removed]; });
  await page.evaluate((k) => window.__rd2.grid().revertChanges(k), keys);
  await sleep(500);
  console.log('revertChanges(', keys.join(','), '):', 'bar:', await barText(page), 'rows', await page.evaluate(() => window.__rd2.rows().length));
  console.log(logs.join('\n'));
  await browser.close();
})();
