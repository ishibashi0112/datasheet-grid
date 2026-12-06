const { open, waitLoaded, pageInfo, cellBox, SHOTS } = require('./lib.cjs');
const lastChange = (page) => page.evaluate(() => { const l = window.__pg1.log.rowsChanges; return l.length ? l[l.length - 1].changedIds : null; });
const nChanges = (page) => page.evaluate(() => window.__pg1.log.rowsChanges.length);
const row = (page, id) => page.evaluate((id) => { const r = window.__pg1.getRows().find((x) => x.id === id); return r && { customer: r.customer, qty: r.qty, unitPrice: r.unitPrice, memo: r.memo, orderDate: r.orderDate }; }, id);
const scrollBody = (page, top) => page.evaluate((top) => { const el = [...document.querySelectorAll('.ssg-root *')].find((e) => e.scrollHeight > e.clientHeight + 50 && getComputedStyle(e).overflowY !== 'visible' && getComputedStyle(e).overflowY !== 'hidden'); el.scrollTop = top; return el.className; }, top);
(async () => {
  const { browser, page, logs } = await open();
  await page.goto('http://localhost:5681/?page=3&size=50');
  await waitLoaded(page);
  const report = [];
  const step = async (name) => { const n = await nChanges(page); report.push(`${name}: changes#=${n} last=${JSON.stringify(await lastChange(page))} page=${(await pageInfo(page)).page}`); console.log(report[report.length - 1]); };
  // 1) 編集
  let b = await cellBox(page, 'JO-00105', 'customer');
  await page.mouse.click(b.x, b.y);
  await page.keyboard.type('テスト顧客');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  await step('1) edit JO-00105 customer');
  console.log('   ', JSON.stringify(await row(page, 'JO-00105')));
  // 2) コピー 2x2 → 貼り付け
  const a = await cellBox(page, 'JO-00110', 'qty'); const c = await cellBox(page, 'JO-00111', 'unitPrice');
  await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(c.x, c.y, { steps: 5 }); await page.mouse.up();
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(100);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  console.log('   clip', JSON.stringify(clip));
  b = await cellBox(page, 'JO-00115', 'qty');
  await page.mouse.click(b.x, b.y);
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(200);
  await step('2) paste 2x2 at JO-00115 qty');
  // 3) ページの末尾近くへスクロールして 2x2 を JO-00150 に貼る(はみ出す)
  await scrollBody(page, 5000);
  await page.waitForTimeout(300);
  b = await cellBox(page, 'JO-00150', 'qty');
  console.log('   JO-00150 box', JSON.stringify(b), ' JO-00151 exists?', JSON.stringify(await cellBox(page, 'JO-00151', 'qty')));
  await page.mouse.click(b.x, b.y);
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(200);
  await step('3) paste 2x2 at JO-00150 (page end)');
  console.log('   150', JSON.stringify(await row(page, 'JO-00150')), '151', JSON.stringify(await row(page, 'JO-00151')));
  // 4) Delete の範囲(JO-00146..148 memo)
  const d1 = await cellBox(page, 'JO-00146', 'memo'); const d2 = await cellBox(page, 'JO-00148', 'memo');
  await page.mouse.move(d1.x, d1.y); await page.mouse.down(); await page.mouse.move(d2.x, d2.y, { steps: 5 }); await page.mouse.up();
  await page.keyboard.press('Delete');
  await page.waitForTimeout(200);
  await step('4) Delete JO-00146..148 memo');
  // 5) フィルハンドル: JO-00147 unitPrice を選んで下へ引く(ページの末尾を越えて)
  b = await cellBox(page, 'JO-00147', 'unitPrice');
  await page.mouse.click(b.x, b.y);
  await page.waitForTimeout(150);
  const fh = await page.evaluate(() => { const e = document.querySelector('.ssg-fill-handle'); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  console.log('   fill handle', JSON.stringify(fh));
  const tot = await page.evaluate(() => { const e = document.querySelector('.ssg-total-row'); const r = e.getBoundingClientRect(); return { y: r.y + r.height / 2, top: r.top }; });
  await page.mouse.move(fh.x, fh.y); await page.mouse.down();
  await page.mouse.move(fh.x, tot.y + 60, { steps: 12 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: SHOTS + '06-fill-drag-at-page-end.png' });
  await page.mouse.up();
  await page.waitForTimeout(300);
  await step('5) fill handle from JO-00147 unitPrice down past page end');
  console.log('   147..151 unitPrice', JSON.stringify(await page.evaluate(() => ['JO-00147', 'JO-00148', 'JO-00149', 'JO-00150', 'JO-00151', 'JO-00152'].map((id) => window.__pg1.getRows().find((x) => x.id === id).unitPrice))));
  await page.keyboard.press('Escape');
  // 6) 5 ページ目へ行って Ctrl+Z
  await page.click('.ssg-pager--bar button[aria-label="ページ 5"]');
  await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('.ssg-shell')?.focus());
  b = await cellBox(page, 'JO-00205', 'memo');
  await page.mouse.click(b.x, b.y);
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(400);
  await step('6) Ctrl+Z on page 5');
  console.log('   active', JSON.stringify(await page.evaluate(() => window.__pg1.grid.current.getSelection?.() ?? null)));
  await page.screenshot({ path: SHOTS + '07-after-undo.png' });
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  await step('6b) Ctrl+Z again');
  await page.keyboard.press('Control+y');
  await page.waitForTimeout(300);
  await step('6c) Ctrl+Y');
  // 7) getChanges と自分の控え
  const ch = await page.evaluate(() => { const c = window.__pg1.grid.current.getChanges(); return { rowCount: c.rowCount, cellCount: c.cellCount, rows: c.rows.map((r) => `${r.rowKey}:${r.columnKeys.join('|')}`) }; });
  console.log('7) getChanges', JSON.stringify(ch));
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
