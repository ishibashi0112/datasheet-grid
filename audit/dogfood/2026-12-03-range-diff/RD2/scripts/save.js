// 編集 → 保存(先月と比べる / 前の保存と比べる)→ router.refresh() の後の表示と送った中身
const { open, barText, shot, myDiff, BASE } = require('./common');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  await fetch(BASE + '/api/inventory', { method: 'DELETE' });
  const { browser, page, logs } = await open('/');
  // バーの文字の移り変わりを記録
  await page.evaluate(() => {
    window.__barLog = [];
    const rec = () => {
      const t = [...document.querySelectorAll('.ssg-bar-chip--diff')].map((e) => e.textContent).join(' / ');
      const last = window.__barLog[window.__barLog.length - 1];
      if (!last || last.t !== t) window.__barLog.push({ at: Math.round(performance.now()), t });
    };
    new MutationObserver(rec).observe(document.body, { subtree: true, childList: true, characterData: true });
    rec();
  });
  const cell = (rk, ck) => page.locator(`[data-row-key="${rk}"] [data-ssg-col-key="${ck}"]`).first();
  const report = async (label) => {
    const g = await page.evaluate(() => {
      const c = window.__rd2.grid().getChanges();
      return { rowCount: c.rowCount, cellCount: c.cellCount, added: c.addedCount, removed: c.removedCount };
    });
    console.log(`${label}\n   bar: ${await barText(page)}\n   getChanges: ${JSON.stringify(g)}\n   mine: ${JSON.stringify(await myDiff(page))}`);
  };
  await report('initial');
  // 変わっていないセルを直す
  await cell('SKU-0001', 'qty').click();
  await page.keyboard.type('999');
  await page.keyboard.press('Enter');
  await sleep(300);
  await report('SKU-0001 qty -> 999');
  // 変わったセルを先月の値へ打ち直す(SKU-0016 qty 180)
  await cell('SKU-0016', 'qty').click();
  await page.keyboard.type('180');
  await page.keyboard.press('Enter');
  await sleep(300);
  await report('SKU-0016 qty -> 180 (Nov value)');
  console.log('   SKU-0016 qty classes:', await cell('SKU-0016', 'qty').getAttribute('class'));
  console.log('   deco recount-SKU-0016 exists:', await page.locator('[data-ssg-range-decoration="recount-SKU-0016"]').count());
  await page.keyboard.press('Control+z');
  await sleep(300);
  await report('undo');
  await page.keyboard.press('Control+y');
  await sleep(300);
  await report('redo');
  // 保存(先月と比べている間は自分の差分で送る)
  await page.click('[data-testid=save]');
  await sleep(150);
  console.log('status:', await page.textContent('[data-testid=status]'));
  await page.waitForFunction(() => /Saved|failed/.test(document.querySelector('[data-testid=status]')?.textContent ?? ''), null, { timeout: 15000 });
  console.log('status:', await page.textContent('[data-testid=status]'));
  await sleep(2500);
  await report('after save + refresh (vs November)');
  console.log('   sent:', JSON.stringify(await page.evaluate(() => window.__rd2.sent.map((p) => ({ u: p.update.map((r) => r.sku + ':' + r.qty), i: p.insert.length, d: p.delete })))));
  const server = await (await fetch(BASE + '/api/inventory')).json();
  console.log('   server SKU-0001/0016 qty:', server.december.find((r) => r.sku === 'SKU-0001').qty, server.december.find((r) => r.sku === 'SKU-0016').qty, 'saves', server.saves);
  // 前の保存と比べる
  await page.selectOption('[data-testid=mode]', 'saved');
  await sleep(500);
  await report('mode = saved');
  console.log('   nav disabled:', await page.locator('.ssg-bar-diff-nav-btn').evaluateAll((b) => b.map((x) => x.disabled)));
  await cell('SKU-0002', 'qty').click();
  await page.keyboard.type('5');
  await page.keyboard.press('Tab');
  await page.keyboard.type('1234');
  await page.keyboard.press('Enter');
  await sleep(300);
  await report('edit SKU-0002 qty=5, unitPrice=1234');
  const changes = await page.evaluate(() => JSON.stringify(window.__rd2.grid().getChanges().rows.map((r) => ({ k: r.rowKey, cols: r.columnKeys, q: r.row.qty, p: r.row.unitPrice, oq: r.original.qty }))));
  console.log('   getChanges rows:', changes);
  await page.evaluate(() => (window.__barLog.length = 0));
  await page.click('[data-testid=save]');
  await page.waitForFunction(() => /Saved|failed/.test(document.querySelector('[data-testid=status]')?.textContent ?? ''), null, { timeout: 15000 });
  console.log('status:', await page.textContent('[data-testid=status]'));
  await sleep(2500);
  await report('after save + refresh (vs saved)');
  console.log('   bar log during save/refresh:', JSON.stringify(await page.evaluate(() => window.__barLog)));
  // 3〜5 回目の保存(5 回目で失敗)
  for (let n = 3; n <= 6; n++) {
    await cell('SKU-0003', 'qty').click();
    await page.keyboard.type(String(100 + n));
    await page.keyboard.press('Enter');
    await sleep(200);
    await page.click('[data-testid=save]');
    await page.waitForFunction(() => /Saved|failed/.test(document.querySelector('[data-testid=status]')?.textContent ?? ''), null, { timeout: 15000 });
    await sleep(1800);
    console.log(`save #${n}: ${await page.textContent('[data-testid=status]')} | bar: ${await barText(page)}`);
  }
  const server2 = await (await fetch(BASE + '/api/inventory')).json();
  const rows = await page.evaluate(() => window.__rd2.rows());
  const same = JSON.stringify(server2.december) === JSON.stringify(rows);
  console.log('server == client rows:', same, 'server saves', server2.saves, 'log', JSON.stringify(server2.log.map((l) => [l.n, l.update, l.insert, l.delete])));
  await shot(page, 'save-after');
  console.log(logs.join('\n'));
  await browser.close();
})();
