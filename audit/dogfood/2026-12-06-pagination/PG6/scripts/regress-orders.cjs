// 受注の表で同じ操作をして、通知・DOM・サーバーへ送った中身を JSON に出す(1.14.0 と候補で比べる)
const fs = require('fs');
const L = require('./lib.cjs');

(async () => {
  const port = process.argv[2];
  const tag = process.argv[3] || port;
  const out = [];
  const step = async (name, page, extra) => {
    out.push({ name, sig: await L.sig(page), log: await L.takeLog(page), server: await L.serverLog(page), ...(extra || {}) });
  };
  const { browser, page, msgs } = await L.open(port, 'orders', { query: 'delay=500&saveDelay=200' });
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForTimeout(150);
  await step('loading', page, { veil: await page.locator('.veil').count() });
  await page.screenshot({ path: `../shots/reg-${tag}-01-loading.png` });
  await page.waitForFunction(() => !document.querySelector('.veil'));
  await page.waitForTimeout(400);
  await step('loaded', page);
  await page.screenshot({ path: `../shots/reg-${tag}-02-loaded.png` });

  // 1. 打って直す
  await L.clickCell(page, 1, 'customer');
  await page.keyboard.press('F2');
  await page.keyboard.press('Control+a');
  await page.keyboard.type('テスト商事');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  await step('edit', page, { text: await L.cellText(page, 1, 'customer') });

  // 2. validate reject
  await L.clickCell(page, 2, 'qty');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Control+a');
  await page.keyboard.type('-5');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  await step('reject', page, { text: await L.cellText(page, 2, 'qty'), editor: await page.locator('.ssg-cell-editor, [class*="editor"] input').count() });
  await page.keyboard.press('Escape');

  // 3. コピーと貼り付け
  await L.clickCell(page, 3, 'qty');
  await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(200);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  await L.clickCell(page, 5, 'qty');
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(300);
  await step('copy-paste', page, { clip, t5: [await L.cellText(page, 5, 'qty'), await L.cellText(page, 5, 'price')] });

  // 4. Delete と元に戻す
  await L.clickCell(page, 4, 'customer');
  await page.keyboard.press('Delete');
  await page.waitForTimeout(200);
  await step('delete', page, { text: await L.cellText(page, 4, 'customer') });
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  await step('undo', page, { text: await L.cellText(page, 4, 'customer') });

  // 5. Ctrl+D
  await L.clickCell(page, 3, 'memo');
  await page.keyboard.press('Enter');
  await page.keyboard.type('要確認');
  await page.keyboard.press('Enter');
  await L.clickCell(page, 3, 'memo');
  await L.clickCell(page, 6, 'memo', { modifiers: ['Shift'] });
  await page.keyboard.press('Control+d');
  await page.waitForTimeout(300);
  await step('ctrl-d', page, { memo: await Promise.all([3, 4, 5, 6, 7].map((r) => L.cellText(page, r, 'memo'))) });

  // 6. フィルハンドル
  await L.clickCell(page, 3, 'price');
  await page.waitForTimeout(150);
  const fh = await page.locator('.ssg-fill-handle').boundingBox();
  const target = await page.locator(L.cellSel(6, 'price')).first().boundingBox();
  await page.mouse.move(fh.x + 4, fh.y + 4);
  await page.mouse.down();
  await page.mouse.move(fh.x + 4, fh.y + 30, { steps: 4 });
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  await step('fill', page, { price: await Promise.all([3, 4, 5, 6, 7].map((r) => L.cellText(page, r, 'price'))) });

  // 7. 検索と置換(UI)
  await L.clickCell(page, 0, 'customer');
  await page.keyboard.press('Control+h');
  await page.waitForTimeout(300);
  await page.keyboard.type('ひかり薬局');
  await page.waitForTimeout(600);
  await page.getByRole('textbox', { name: '置換後の文字' }).click();
  await page.keyboard.type('ひかり調剤薬局');
  await page.getByRole('button', { name: 'すべて置換' }).click();
  await page.waitForTimeout(1200);
  await step('replaceAll', page);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);

  // 8. 並べ替え(Shift+見出し)
  const hdr = page.getByRole('columnheader', { name: /^顧客/ }).first();
  const hb = await hdr.boundingBox();
  await page.keyboard.down('Shift');
  await page.mouse.click(hb.x + 30, hb.y + hb.height / 2);
  await page.keyboard.up('Shift');
  await page.waitForTimeout(400);
  await step('sort', page, { state: await page.evaluate(() => window.__h.orders.getState()) });

  // 9. 入力行
  const ok = await page.evaluate(() => window.__h.orders.focusNewRow());
  await page.waitForTimeout(200);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await page.keyboard.type('新規顧客');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  await step('newRow', page, { ok, rowsLen: await page.evaluate(() => window.__h.orders.getRowCounts()) });

  // 10. 変更と保存
  const changes = await page.evaluate(() => {
    const c = window.__h.orders.getChanges();
    return { rowCount: c.rowCount, cellCount: c.cellCount, addedCount: c.addedCount, removedCount: c.removedCount, rows: c.rows.map((r) => [r.rowKey, r.columnKeys]) };
  });
  await page.getByRole('button', { name: /^保存/ }).click();
  await page.waitForTimeout(900);
  await step('save', page, { changes });

  // 11. CSV
  await page.getByRole('button', { name: 'CSV(全部)' }).click();
  await page.getByRole('button', { name: '状態を控える' }).click();
  await step('csv-state', page);
  await page.screenshot({ path: `../shots/reg-${tag}-03-after.png` });

  // 12. 開き直す(initialState)
  await page.reload();
  await page.waitForFunction(() => window.__log && document.querySelector('.ssg-root') && !document.querySelector('.veil'));
  await page.waitForTimeout(500);
  await step('reload', page, { state: await page.evaluate(() => window.__h.orders.getState()) });

  out.push({ name: 'console', msgs });
  fs.writeFileSync(`../out-reg-orders-${tag}.json`, JSON.stringify(out, null, 1));
  console.log('done', tag, msgs.length);
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
