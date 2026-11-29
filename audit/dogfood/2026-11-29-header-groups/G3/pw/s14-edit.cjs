const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ init: () => localStorage.clear(), viewport: { width: 1400, height: 700 } });
  const cell = (rowKey, colKey) => page.evaluate(([r, c]) => {
    const el = document.querySelector(`[role="row"][data-row-key="${r}"] [role="gridcell"][data-ssg-col-key="${c}"]`);
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2, text: el.textContent.trim(), save: el.getAttribute('data-ssg-save') || el.querySelector('[data-ssg-save]')?.getAttribute('data-ssg-save') || null };
  }, [rowKey, colKey]);
  const server = (id) => page.evaluate((id) => window.__server.getServerRow(id), id);
  const events = () => page.evaluate(() => window.__events.splice(0));
  const updates = () => page.evaluate(() => window.__server.serverLog.filter((e) => e.kind === 'updateRows').splice(-3).map((e) => JSON.stringify(e.detail)));

  // 1) 成功する保存: 行 1 の数量を 7 に
  await page.selectOption('[data-testid="fail-mode"]', 'never');
  let c = await cell(1, 'qty');
  console.log('before', c.text, (await cell(1, 'amount')).text, JSON.stringify(await server(1)));
  await page.mouse.click(c.x, c.y);
  await page.keyboard.type('7');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  console.log('保存中', JSON.stringify(await cell(1, 'qty')), (await cell(1, 'amount')).text);
  await L.shot(page, '14-saving');
  await page.waitForTimeout(1200);
  console.log('保存後', JSON.stringify(await cell(1, 'qty')), (await cell(1, 'amount')).text, JSON.stringify(await server(1)));
  console.log('  updates', await updates());

  // 2) 失敗する保存
  await page.selectOption('[data-testid="fail-mode"]', 'always');
  c = await cell(2, 'qty');
  console.log('before', c.text);
  await page.mouse.click(c.x, c.y);
  await page.keyboard.type('99');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  console.log('保存中', JSON.stringify(await cell(2, 'qty')));
  await page.waitForTimeout(1200);
  console.log('失敗後', JSON.stringify(await cell(2, 'qty')), JSON.stringify(await server(2)).slice(0, 200));
  console.log('  events', JSON.stringify(await events()));
  const bar = await page.evaluate(() => [...document.querySelectorAll('.ssg-root [role="alert"], .ssg-root [role="status"]')].map((e) => e.textContent.trim()).filter(Boolean));
  console.log('  bars', JSON.stringify(bar));
  await L.shot(page, '14-failed');

  // 3) 配送を閉じて、状態から 2 列を貼り付け(状態 / 数量)
  await page.selectOption('[data-testid="fail-mode"]', 'never');
  await page.evaluate(() => window.__grid.setColumnGroupOpen('shipping', false));
  await page.waitForTimeout(400);
  const before3 = await server(3), before4 = await server(4);
  c = await cell(3, 'status');
  await page.mouse.click(c.x, c.y);
  await page.evaluate(() => navigator.clipboard.writeText('保留\t11\n受付\t12'));
  await page.keyboard.press('Control+V');
  await page.waitForTimeout(1500);
  const a3 = await server(3), a4 = await server(4);
  console.log('貼り付け後 3:', before3.status, before3.qty, before3.address, '→', a3.status, a3.qty, a3.address);
  console.log('貼り付け後 4:', before4.status, before4.qty, before4.address, '→', a4.status, a4.qty, a4.address);
  console.log('  updates', await updates());
  // 4) 閉じた配送をまたぐ範囲のコピーと Delete(会社名〜数量)
  c = await cell(5, 'contact');
  const d = await cell(6, 'qty');
  await page.mouse.click(c.x, c.y);
  await page.keyboard.down('Shift');
  await page.mouse.click(d.x, d.y);
  await page.keyboard.up('Shift');
  await page.keyboard.press('Control+C');
  await page.waitForTimeout(300);
  console.log('コピー:', JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())));
  const b5 = await server(5);
  await page.keyboard.press('Delete');
  await page.waitForTimeout(1500);
  const a5 = await server(5);
  console.log('Delete 後 5:', JSON.stringify({ contact: [b5.contact, a5.contact], address: [b5.address, a5.address], deliveryDate: [b5.deliveryDate, a5.deliveryDate], status: [b5.status, a5.status], qty: [b5.qty, a5.qty], phone: [b5.phone, a5.phone] }));
  console.log('  updates', await updates());
  await L.shot(page, '14-after-delete');
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
